use rusqlite::Connection;

/// Ordered schema migrations. Index + 1 = the schema version each entry produces.
const MIGRATIONS: &[&str] = &[
    include_str!("migrations/001_groups_children.sql"),
    include_str!("migrations/002_planner.sql"),
    include_str!("migrations/003_common_blocks.sql"),
];

/// Applies all pending migrations in order. Each one runs in its own
/// transaction together with the PRAGMA user_version bump, so a failed
/// migration leaves no partial schema behind.
pub fn migrate(conn: &mut Connection) -> rusqlite::Result<()> {
    let current = super::schema_version(conn)?;
    for (index, sql) in MIGRATIONS.iter().enumerate().skip(current as usize) {
        let version = (index + 1) as u32;
        let tx = conn.transaction()?;
        tx.execute_batch(sql)?;
        tx.pragma_update(None, "user_version", version)?;
        tx.commit()?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::schema_version;

    const CREATED_AT: &str = "2026-12-01T00:00:00Z";

    fn migrate_to_v2(conn: &mut Connection) {
        for (index, sql) in MIGRATIONS.iter().enumerate().take(2) {
            let version = (index + 1) as u32;
            let tx = conn.transaction().unwrap();
            tx.execute_batch(sql).unwrap();
            tx.pragma_update(None, "user_version", version).unwrap();
            tx.commit().unwrap();
        }
    }

    #[test]
    fn creates_tables_sets_version_and_is_idempotent() {
        let mut conn = Connection::open_in_memory().unwrap();
        migrate(&mut conn).unwrap();

        assert_eq!(schema_version(&conn).unwrap(), 3);

        let tables: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM sqlite_master
                 WHERE type = 'table' AND name IN
                 ('groups', 'children', 'events', 'day_notes', 'school_years')",
                [],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(tables, 5);

        migrate(&mut conn).unwrap();
        assert_eq!(schema_version(&conn).unwrap(), 3);
    }

    #[test]
    fn upgrade_from_v2_preserves_events_and_allows_shared_entries() {
        let mut conn = Connection::open_in_memory().unwrap();
        conn.pragma_update(None, "foreign_keys", "ON").unwrap();
        migrate_to_v2(&mut conn);
        assert_eq!(schema_version(&conn).unwrap(), 2);

        conn.execute(
            "INSERT INTO groups (id, name, created_at, updated_at)
             VALUES (1, 'Kredki', ?1, ?1)",
            [CREATED_AT],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO events
                 (id, group_id, kind, title, date_start, time_start, time_end, rrule,
                  is_english, note, created_at, updated_at)
             VALUES (1, 1, 'lesson', 'Temat', '2026-12-07', '09:00', '10:00',
                     'FREQ=DAILY', 0, 'Notatka', ?1, ?1)",
            [CREATED_AT],
        )
        .unwrap();

        migrate(&mut conn).unwrap();
        assert_eq!(schema_version(&conn).unwrap(), 3);

        let (group_id, title, rrule): (i64, Option<String>, Option<String>) = conn
            .query_row(
                "SELECT group_id, title, rrule FROM events WHERE id = 1",
                [],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
            )
            .unwrap();
        assert_eq!(group_id, 1);
        assert_eq!(title.as_deref(), Some("Temat"));
        assert_eq!(rrule.as_deref(), Some("FREQ=DAILY"));

        conn.execute(
            "INSERT INTO events
                 (group_id, kind, date_start, is_english, created_at, updated_at)
             VALUES (NULL, 'walk', '2026-12-08', 0, ?1, ?1)",
            [CREATED_AT],
        )
        .unwrap();
        let shared_group: Option<i64> = conn
            .query_row(
                "SELECT group_id FROM events WHERE date_start = '2026-12-08'",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(shared_group, None);

        let indexes: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM sqlite_master
                 WHERE type = 'index' AND tbl_name = 'events'
                   AND name IN ('idx_events_group_date', 'idx_events_date')",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(indexes, 2);
    }

    #[test]
    fn at_most_one_group_can_be_own() {
        let mut conn = Connection::open_in_memory().unwrap();
        migrate(&mut conn).unwrap();

        conn.execute(
            "INSERT INTO groups (name, is_own, created_at, updated_at)
             VALUES ('Kredki', 1, ?1, ?1)",
            [CREATED_AT],
        )
        .unwrap();

        let second = conn.execute(
            "INSERT INTO groups (name, is_own, created_at, updated_at)
             VALUES ('Fasolki', 1, ?1, ?1)",
            [CREATED_AT],
        );

        let err = second.unwrap_err();
        assert!(
            err.to_string()
                .contains("UNIQUE constraint failed: groups.is_own"),
            "unexpected error: {err}"
        );
    }

    #[test]
    fn planner_tables_enforce_check_and_foreign_key_constraints() {
        let mut conn = Connection::open_in_memory().unwrap();
        migrate(&mut conn).unwrap();

        conn.execute(
            "INSERT INTO groups (name, is_english, is_own, created_at, updated_at)
             VALUES ('Kredki', 1, 0, ?1, ?1)",
            [CREATED_AT],
        )
        .unwrap();

        let bad_kind = conn.execute(
            "INSERT INTO events (group_id, kind, date_start, time_start, time_end,
                                 is_english, created_at, updated_at)
             VALUES (1, 'trip', '2026-12-07', '09:00', '10:00', 0, ?1, ?1)",
            [CREATED_AT],
        );
        assert!(
            bad_kind
                .unwrap_err()
                .to_string()
                .contains("CHECK constraint failed"),
            "events.kind CHECK did not fire"
        );

        let bad_scope = conn.execute(
            "INSERT INTO day_notes (group_id, date, scope, theme, created_at, updated_at)
             VALUES (1, '2026-12-07', 'holiday', 'Winter', ?1, ?1)",
            [CREATED_AT],
        );
        assert!(
            bad_scope
                .unwrap_err()
                .to_string()
                .contains("CHECK constraint failed"),
            "day_notes.scope CHECK did not fire"
        );

        let missing_group = conn.execute(
            "INSERT INTO events (group_id, kind, date_start, is_english, created_at, updated_at)
             VALUES (999, 'lesson', '2026-12-07', 0, ?1, ?1)",
            [CREATED_AT],
        );
        assert!(
            missing_group
                .unwrap_err()
                .to_string()
                .contains("FOREIGN KEY constraint failed"),
            "events.group_id FK did not fire"
        );
    }
}
