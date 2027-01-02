//! Persistence for groups: handwritten SQL over rusqlite.

use super::map_not_found;
use crate::domain::{Group, GroupInput};
use crate::error::{Error, Result};
use crate::time_util;
use rusqlite::{Connection, OptionalExtension, Row, params};

const GROUP_COLUMNS: &str = "id, name, is_english, is_own, note, created_at, updated_at";

fn row_to_group(row: &Row<'_>) -> rusqlite::Result<Group> {
    Ok(Group {
        id: row.get(0)?,
        name: row.get(1)?,
        is_english: row.get(2)?,
        is_own: row.get(3)?,
        note: row.get(4)?,
        created_at: row.get(5)?,
        updated_at: row.get(6)?,
    })
}

/// Lists groups: the teacher's own group first, then by name
/// (case-insensitive).
pub fn list(conn: &Connection) -> Result<Vec<Group>> {
    let mut stmt = conn.prepare_cached(&format!(
        "SELECT {GROUP_COLUMNS} FROM groups ORDER BY is_own DESC, name COLLATE NOCASE"
    ))?;
    let groups = stmt
        .query_map([], row_to_group)?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(groups)
}

pub fn get(conn: &Connection, id: i64) -> Result<Group> {
    conn.prepare_cached(&format!("SELECT {GROUP_COLUMNS} FROM groups WHERE id = ?1"))?
        .query_row([id], row_to_group)
        .map_err(map_not_found)
}

/// Creates a group. Creating a second own group fails with
/// `OwnGroupAlreadyExists`; use `mark_own` to move the flag instead.
pub fn create(conn: &Connection, input: &GroupInput) -> Result<Group> {
    if input.is_own {
        ensure_no_other_own_group(conn, None)?;
    }
    let now = time_util::now_utc();
    conn.execute(
        "INSERT INTO groups (name, is_english, is_own, note, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?5)",
        params![input.name, input.is_english, input.is_own, input.note, now],
    )?;
    get(conn, conn.last_insert_rowid())
}

/// Replaces a group's editable fields. Setting `is_own` on a group while
/// another one holds the flag fails; use `mark_own` to move it.
pub fn update(conn: &Connection, id: i64, input: &GroupInput) -> Result<Group> {
    if input.is_own {
        ensure_no_other_own_group(conn, Some(id))?;
    }
    let changed = conn.execute(
        "UPDATE groups
         SET name = ?2, is_english = ?3, is_own = ?4, note = ?5, updated_at = ?6
         WHERE id = ?1",
        params![
            id,
            input.name,
            input.is_english,
            input.is_own,
            input.note,
            time_util::now_utc()
        ],
    )?;
    if changed == 0 {
        return Err(Error::NotFound);
    }
    get(conn, id)
}

/// Deletes a group. A group that still has children, group-specific events or
/// day notes cannot be deleted; remove those first. Shared events have no
/// group id and do not block deletion.
pub fn delete(conn: &Connection, id: i64) -> Result<()> {
    let children: i64 = conn.query_row(
        "SELECT COUNT(*) FROM children WHERE group_id = ?1",
        [id],
        |row| row.get(0),
    )?;
    if children > 0 {
        return Err(Error::GroupHasChildren(id));
    }
    let events: i64 = conn.query_row(
        "SELECT COUNT(*) FROM events WHERE group_id = ?1",
        [id],
        |row| row.get(0),
    )?;
    if events > 0 {
        return Err(Error::GroupHasEvents(id));
    }
    let notes: i64 = conn.query_row(
        "SELECT COUNT(*) FROM day_notes WHERE group_id = ?1",
        [id],
        |row| row.get(0),
    )?;
    if notes > 0 {
        return Err(Error::GroupHasDayNotes(id));
    }
    let changed = conn.execute("DELETE FROM groups WHERE id = ?1", [id])?;
    if changed == 0 {
        return Err(Error::NotFound);
    }
    Ok(())
}

/// Marks a group as the teacher's own group, demoting the previous one
/// in the same transaction. The invariant is also enforced by the
/// partial unique index `idx_groups_own`.
pub fn mark_own(conn: &mut Connection, id: i64) -> Result<()> {
    let tx = conn.transaction()?;
    get(&tx, id)?;
    tx.execute("UPDATE groups SET is_own = 0 WHERE is_own = 1", [])?;
    let changed = tx.execute(
        "UPDATE groups SET is_own = 1, updated_at = ?2 WHERE id = ?1",
        params![id, time_util::now_utc()],
    )?;
    debug_assert_eq!(changed, 1);
    tx.commit()?;
    Ok(())
}

fn ensure_no_other_own_group(conn: &Connection, except_id: Option<i64>) -> Result<()> {
    let other_own: Option<i64> = conn
        .query_row(
            "SELECT id FROM groups WHERE is_own = 1 AND (?1 IS NULL OR id != ?1)",
            params![except_id],
            |row| row.get(0),
        )
        .optional()?;
    if other_own.is_some() {
        return Err(Error::OwnGroupAlreadyExists);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db;
    use crate::domain::{ChildInput, DayNoteInput, DayNoteScope, EventInput, EventKind};
    use crate::repo::{children, day_notes, events};

    fn group(name: &str) -> GroupInput {
        GroupInput {
            name: name.to_string(),
            is_english: true,
            is_own: false,
            note: None,
        }
    }

    #[test]
    fn create_and_get_roundtrip() {
        let conn = db::open_test();
        let created = create(&conn, &group("Kredki")).unwrap();
        assert_eq!(created.name, "Kredki");
        assert!(created.is_english);
        assert_eq!(created.created_at, created.updated_at);
        assert_eq!(get(&conn, created.id).unwrap(), created);
    }

    #[test]
    fn create_second_own_group_fails() {
        let conn = db::open_test();
        let mut own = group("Kredki");
        own.is_own = true;
        create(&conn, &own).unwrap();
        assert!(matches!(
            create(&conn, &own),
            Err(Error::OwnGroupAlreadyExists)
        ));
    }

    #[test]
    fn mark_own_demotes_the_previous_group() {
        let mut conn = db::open_test();
        let a = create(&conn, &group("Kredki")).unwrap();
        let b = create(&conn, &group("Biedronki")).unwrap();

        mark_own(&mut conn, a.id).unwrap();
        assert!(get(&conn, a.id).unwrap().is_own);

        mark_own(&mut conn, b.id).unwrap();
        assert!(!get(&conn, a.id).unwrap().is_own);
        assert!(get(&conn, b.id).unwrap().is_own);
    }

    #[test]
    fn mark_own_missing_group_is_not_found() {
        let mut conn = db::open_test();
        assert!(matches!(mark_own(&mut conn, 1), Err(Error::NotFound)));
    }

    #[test]
    fn update_replaces_fields_and_keeps_own_flag() {
        let conn = db::open_test();
        let mut own = group("Kredki");
        own.is_own = true;
        let created = create(&conn, &own).unwrap();

        let mut changed = group("Kredki starsze");
        changed.is_own = true;
        changed.is_english = false;
        let updated = update(&conn, created.id, &changed).unwrap();

        assert_eq!(updated.name, "Kredki starsze");
        assert!(!updated.is_english);
        assert!(updated.is_own);
    }

    #[test]
    fn update_missing_group_is_not_found() {
        let conn = db::open_test();
        assert!(matches!(
            update(&conn, 1, &group("Kredki")),
            Err(Error::NotFound)
        ));
    }

    #[test]
    fn list_orders_own_group_first_then_name() {
        let conn = db::open_test();
        create(&conn, &group("Kredki")).unwrap();
        let mut own = group("Biedronki");
        own.is_own = true;
        create(&conn, &own).unwrap();
        create(&conn, &group("Ada")).unwrap();

        let names: Vec<String> = list(&conn).unwrap().into_iter().map(|g| g.name).collect();
        assert_eq!(names, vec!["Biedronki", "Ada", "Kredki"]);
    }

    #[test]
    fn delete_group_with_children_is_blocked() {
        let conn = db::open_test();
        let created = create(&conn, &group("Kredki")).unwrap();
        children::create(
            &conn,
            &ChildInput {
                group_id: created.id,
                first_name: "Ala".to_string(),
                last_name: None,
                active: true,
                note: None,
            },
        )
        .unwrap();
        assert!(matches!(
            delete(&conn, created.id),
            Err(Error::GroupHasChildren(_))
        ));
    }

    #[test]
    fn delete_empty_group_succeeds_and_missing_is_not_found() {
        let conn = db::open_test();
        let created = create(&conn, &group("Kredki")).unwrap();
        delete(&conn, created.id).unwrap();
        assert!(matches!(delete(&conn, created.id), Err(Error::NotFound)));
    }

    #[test]
    fn delete_group_with_events_is_blocked() {
        let conn = db::open_test();
        let created = create(&conn, &group("Kredki")).unwrap();
        events::create(
            &conn,
            &EventInput {
                group_id: Some(created.id),
                kind: EventKind::Lesson,
                title: None,
                date_start: "2026-12-07".to_string(),
                time_start: "09:00".to_string(),
                time_end: "10:00".to_string(),
                is_english: false,
                note: None,
            },
        )
        .unwrap();
        assert!(matches!(
            delete(&conn, created.id),
            Err(Error::GroupHasEvents(_))
        ));
    }

    #[test]
    fn delete_group_succeeds_when_shared_events_exist() {
        let conn = db::open_test();
        let created = create(&conn, &group("Kredki")).unwrap();
        let shared = events::create(
            &conn,
            &EventInput {
                group_id: None,
                kind: EventKind::Lesson,
                title: Some("Wspólny blok".to_string()),
                date_start: "2026-12-07".to_string(),
                time_start: "09:00".to_string(),
                time_end: "10:00".to_string(),
                is_english: false,
                note: None,
            },
        )
        .unwrap();

        delete(&conn, created.id).unwrap();
        assert_eq!(events::get(&conn, shared.id).unwrap().group_id, None);
    }

    #[test]
    fn delete_group_with_day_notes_is_blocked() {
        let conn = db::open_test();
        let created = create(&conn, &group("Kredki")).unwrap();
        day_notes::set(
            &conn,
            &DayNoteInput {
                group_id: created.id,
                date: "2026-12-07".to_string(),
                scope: DayNoteScope::Theme,
                content: Some("Zima".to_string()),
            },
        )
        .unwrap();
        assert!(matches!(
            delete(&conn, created.id),
            Err(Error::GroupHasDayNotes(_))
        ));
    }
}
