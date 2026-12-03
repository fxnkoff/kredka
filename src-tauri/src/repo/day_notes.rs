//! Persistence for day notes: handwritten SQL over rusqlite.

use super::{ensure_date_range, ensure_group_exists};
use crate::domain::{DayNote, DayNoteInput, DayNoteScope};
use crate::error::Result;
use crate::time_util;
use rusqlite::{params, Connection, Row};

const NOTE_COLUMNS: &str = "id, group_id, date, scope, theme, note, created_at, updated_at";

fn row_to_day_note(row: &Row<'_>) -> rusqlite::Result<DayNote> {
    let raw_scope: String = row.get(3)?;
    let scope = DayNoteScope::parse(&raw_scope).map_err(|err| {
        rusqlite::Error::FromSqlConversionFailure(3, rusqlite::types::Type::Text, Box::new(err))
    })?;
    // The scope decides which column carries the content; only our own
    // writes populate them, so the fallback never triggers in practice.
    let content = match scope {
        DayNoteScope::Theme => row.get::<_, Option<String>>(4)?,
        DayNoteScope::English => row.get::<_, Option<String>>(5)?,
    }
    .unwrap_or_default();
    Ok(DayNote {
        id: row.get(0)?,
        group_id: row.get(1)?,
        date: row.get(2)?,
        scope,
        content,
        created_at: row.get(6)?,
        updated_at: row.get(7)?,
    })
}

/// Upserts a day note: exactly one row per (group, date, scope), so the
/// theme and the English note of a day stay independent. Content set to
/// `None` removes the row; a cleared note never lingers as an empty
/// entry.
pub fn set(conn: &Connection, input: &DayNoteInput) -> Result<()> {
    input.validate()?;
    ensure_group_exists(conn, input.group_id)?;
    let now = time_util::now_utc();
    match &input.content {
        Some(content) => {
            let sql = match input.scope {
                DayNoteScope::Theme => {
                    "INSERT INTO day_notes (group_id, date, scope, theme, created_at, updated_at)
                     VALUES (?1, ?2, 'theme', ?3, ?4, ?4)
                     ON CONFLICT (group_id, date, scope)
                     DO UPDATE SET theme = excluded.theme, updated_at = excluded.updated_at"
                }
                DayNoteScope::English => {
                    "INSERT INTO day_notes (group_id, date, scope, note, created_at, updated_at)
                     VALUES (?1, ?2, 'english', ?3, ?4, ?4)
                     ON CONFLICT (group_id, date, scope)
                     DO UPDATE SET note = excluded.note, updated_at = excluded.updated_at"
                }
            };
            conn.prepare_cached(sql)?
                .execute(params![input.group_id, input.date, content, now])?;
        }
        None => {
            conn.prepare_cached(
                "DELETE FROM day_notes
                 WHERE group_id = ?1 AND date = ?2 AND scope = ?3",
            )?
            .execute(params![input.group_id, input.date, input.scope.as_str()])?;
        }
    }
    Ok(())
}

/// Lists day notes within a date range (inclusive), optionally narrowed
/// to one group, ordered by date then scope.
pub fn list(
    conn: &Connection,
    group_id: Option<i64>,
    from: &str,
    to: &str,
) -> Result<Vec<DayNote>> {
    ensure_date_range(from, to)?;
    let mut stmt = conn.prepare_cached(&format!(
        "SELECT {NOTE_COLUMNS} FROM day_notes
         WHERE (?1 IS NULL OR group_id = ?1)
           AND date BETWEEN ?2 AND ?3
         ORDER BY date, scope"
    ))?;
    let notes = stmt
        .query_map(params![group_id, from, to], row_to_day_note)?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(notes)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db;
    use crate::error::Error;
    use crate::domain::GroupInput;
    use crate::repo::groups;

    fn group(name: &str) -> GroupInput {
        GroupInput {
            name: name.to_string(),
            is_english: true,
            is_own: false,
            note: None,
        }
    }

    fn note(group_id: i64, date: &str, scope: DayNoteScope) -> DayNoteInput {
        DayNoteInput {
            group_id,
            date: date.to_string(),
            scope,
            content: Some("Zima w przedszkolu".to_string()),
        }
    }

    #[test]
    fn set_upserts_and_lists_both_scopes() {
        let conn = db::open_test();
        let group = groups::create(&conn, &group("Kredki")).unwrap();

        set(&conn, &note(group.id, "2026-12-07", DayNoteScope::Theme)).unwrap();
        set(&conn, &note(group.id, "2026-12-07", DayNoteScope::English)).unwrap();

        let notes = list(&conn, Some(group.id), "2026-12-01", "2026-12-31").unwrap();
        assert_eq!(notes.len(), 2);
        // 'english' sorts before 'theme'.
        assert_eq!(notes[0].scope, DayNoteScope::English);
        assert_eq!(notes[0].content, "Zima w przedszkolu");
        assert_eq!(notes[1].scope, DayNoteScope::Theme);
    }

    #[test]
    fn set_replaces_content_on_second_write() {
        let conn = db::open_test();
        let group = groups::create(&conn, &group("Kredki")).unwrap();

        set(&conn, &note(group.id, "2026-12-07", DayNoteScope::Theme)).unwrap();
        let mut changed = note(group.id, "2026-12-07", DayNoteScope::Theme);
        changed.content = Some("Jesien".to_string());
        set(&conn, &changed).unwrap();

        let notes = list(&conn, Some(group.id), "2026-12-01", "2026-12-31").unwrap();
        assert_eq!(notes.len(), 1);
        assert_eq!(notes[0].content, "Jesien");
    }

    #[test]
    fn set_with_none_content_removes_the_note_idempotently() {
        let conn = db::open_test();
        let group = groups::create(&conn, &group("Kredki")).unwrap();

        set(&conn, &note(group.id, "2026-12-07", DayNoteScope::Theme)).unwrap();
        let mut cleared = note(group.id, "2026-12-07", DayNoteScope::Theme);
        cleared.content = None;
        set(&conn, &cleared).unwrap();
        assert_eq!(
            list(&conn, Some(group.id), "2026-12-01", "2026-12-31")
                .unwrap()
                .len(),
            0
        );

        // Removing a never-stored note is not an error either.
        set(&conn, &cleared).unwrap();
    }

    #[test]
    fn set_with_unknown_group_fails() {
        let conn = db::open_test();
        assert!(matches!(
            set(&conn, &note(999, "2026-12-07", DayNoteScope::Theme)),
            Err(Error::InvalidGroupId(999))
        ));
    }

    #[test]
    fn list_narrows_to_group_and_range() {
        let conn = db::open_test();
        let a = groups::create(&conn, &group("Kredki")).unwrap();
        let b = groups::create(&conn, &group("Biedronki")).unwrap();
        set(&conn, &note(a.id, "2026-12-07", DayNoteScope::Theme)).unwrap();
        set(&conn, &note(b.id, "2026-12-08", DayNoteScope::Theme)).unwrap();

        assert_eq!(
            list(&conn, Some(a.id), "2026-12-01", "2026-12-31")
                .unwrap()
                .len(),
            1
        );
        assert_eq!(
            list(&conn, None, "2026-12-01", "2026-12-31").unwrap().len(),
            2
        );
        assert_eq!(
            list(&conn, None, "2026-12-08", "2026-12-08").unwrap().len(),
            1
        );
    }
}
