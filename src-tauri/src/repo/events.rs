//! Persistence for planner events: handwritten SQL over rusqlite.

use super::{ensure_date_range, ensure_group_exists, map_not_found};
use crate::domain::{Event, EventInput, EventKind};
use crate::error::{Error, Result};
use crate::time_util;
use rusqlite::{Connection, Row, params};

const EVENT_COLUMNS: &str = "id, group_id, kind, title, date_start, time_start, time_end, is_english, note, created_at, updated_at";

fn row_to_event(row: &Row<'_>) -> rusqlite::Result<Event> {
    let kind: String = row.get(2)?;
    Ok(Event {
        id: row.get(0)?,
        group_id: row.get(1)?,
        kind: EventKind::parse(&kind).map_err(|err| {
            rusqlite::Error::FromSqlConversionFailure(2, rusqlite::types::Type::Text, Box::new(err))
        })?,
        title: row.get(3)?,
        date_start: row.get(4)?,
        time_start: row.get(5)?,
        time_end: row.get(6)?,
        is_english: row.get(7)?,
        note: row.get(8)?,
        created_at: row.get(9)?,
        updated_at: row.get(10)?,
    })
}

/// A shared event needs no group check; a group-specific event must reference
/// an existing group. Sharing is always explicit and never inferred from kind.
fn ensure_event_group_exists(conn: &Connection, group_id: Option<i64>) -> Result<()> {
    if let Some(id) = group_id {
        ensure_group_exists(conn, id)?;
    }
    Ok(())
}

/// Lists events within a date range (inclusive), ordered by date then start
/// time. `Some(group)` includes that group's events and shared events; `None`
/// lists every group and shared events. Entries without times sort first,
/// matching the "background entries on top" layout.
pub fn list(conn: &Connection, group_id: Option<i64>, from: &str, to: &str) -> Result<Vec<Event>> {
    ensure_date_range(from, to)?;
    let mut stmt = conn.prepare_cached(&format!(
        "SELECT {EVENT_COLUMNS} FROM events
         WHERE (?1 IS NULL OR group_id = ?1 OR group_id IS NULL)
           AND date_start BETWEEN ?2 AND ?3
         ORDER BY date_start, time_start, time_end, id"
    ))?;
    let events = stmt
        .query_map(params![group_id, from, to], row_to_event)?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(events)
}

pub fn get(conn: &Connection, id: i64) -> Result<Event> {
    conn.prepare_cached(&format!("SELECT {EVENT_COLUMNS} FROM events WHERE id = ?1"))?
        .query_row([id], row_to_event)
        .map_err(map_not_found)
}

/// Creates an event. Domain validation runs first, then the optional group is
/// checked explicitly; the database constraints are the safety net, not the
/// primary check. `group_id = None` explicitly creates a shared event.
/// `rrule` stays NULL: the planner is single-occurrence only until M3.
pub fn create(conn: &Connection, input: &EventInput) -> Result<Event> {
    input.validate()?;
    ensure_event_group_exists(conn, input.group_id)?;
    let now = time_util::now_utc();
    conn.execute(
        "INSERT INTO events
             (group_id, kind, title, date_start, time_start, time_end, is_english,
              note, rrule, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, NULL, ?9, ?9)",
        params![
            input.group_id,
            input.kind.as_str(),
            input.title,
            input.date_start,
            input.time_start,
            input.time_end,
            input.is_english,
            input.note,
            now
        ],
    )?;
    get(conn, conn.last_insert_rowid())
}

/// Replaces an event's editable fields, including a move between a group and
/// shared scope. `rrule` stays untouched: recurring events arrive in M3.
pub fn update(conn: &Connection, id: i64, input: &EventInput) -> Result<Event> {
    input.validate()?;
    ensure_event_group_exists(conn, input.group_id)?;
    let changed = conn.execute(
        "UPDATE events
         SET group_id = ?2, kind = ?3, title = ?4, date_start = ?5, time_start = ?6,
             time_end = ?7, is_english = ?8, note = ?9, updated_at = ?10
         WHERE id = ?1",
        params![
            id,
            input.group_id,
            input.kind.as_str(),
            input.title,
            input.date_start,
            input.time_start,
            input.time_end,
            input.is_english,
            input.note,
            time_util::now_utc()
        ],
    )?;
    if changed == 0 {
        return Err(Error::NotFound);
    }
    get(conn, id)
}

/// Permanently deletes an event.
pub fn delete(conn: &Connection, id: i64) -> Result<()> {
    let changed = conn.execute("DELETE FROM events WHERE id = ?1", [id])?;
    if changed == 0 {
        return Err(Error::NotFound);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db;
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

    fn event_with_group(group_id: Option<i64>, date: &str) -> EventInput {
        EventInput {
            group_id,
            kind: EventKind::Lesson,
            title: Some("Temat".to_string()),
            date_start: date.to_string(),
            time_start: Some("09:00".to_string()),
            time_end: Some("10:15".to_string()),
            is_english: false,
            note: None,
        }
    }

    fn event(group_id: i64, date: &str) -> EventInput {
        event_with_group(Some(group_id), date)
    }

    fn shared_event(date: &str) -> EventInput {
        event_with_group(None, date)
    }

    #[test]
    fn create_and_get_roundtrip() {
        let conn = db::open_test();
        let group = groups::create(&conn, &group("Kredki")).unwrap();
        let created = create(&conn, &event(group.id, "2026-12-07")).unwrap();

        assert_eq!(created.group_id, Some(group.id));
        assert_eq!(created.kind, EventKind::Lesson);
        assert_eq!(created.title.as_deref(), Some("Temat"));
        assert_eq!(created.date_start, "2026-12-07");
        assert_eq!(created.time_start.as_deref(), Some("09:00"));
        assert_eq!(created.time_end.as_deref(), Some("10:15"));
        assert_eq!(get(&conn, created.id).unwrap(), created);
    }

    #[test]
    fn create_shared_event_roundtrip() {
        let conn = db::open_test();
        let created = create(&conn, &shared_event("2026-12-07")).unwrap();

        assert_eq!(created.group_id, None);
        assert_eq!(get(&conn, created.id).unwrap().group_id, None);
    }

    #[test]
    fn grouped_meal_is_not_implicitly_shared() {
        let conn = db::open_test();
        let group = groups::create(&conn, &group("Kredki")).unwrap();
        let mut input = event(group.id, "2026-12-07");
        input.kind = EventKind::Meal;

        let created = create(&conn, &input).unwrap();
        assert_eq!(created.group_id, Some(group.id));
    }

    #[test]
    fn create_with_unknown_group_fails() {
        let conn = db::open_test();
        assert!(matches!(
            create(&conn, &event(999, "2026-12-07")),
            Err(Error::InvalidGroupId(999))
        ));
    }

    #[test]
    fn create_rejects_invalid_input_before_touching_the_database() {
        let conn = db::open_test();
        // Validation runs before the group check, so a bad date is
        // reported even when the group does not exist either.
        assert!(matches!(
            create(&conn, &event(999, "2026-02-30")),
            Err(Error::InvalidDate(_))
        ));
    }

    #[test]
    fn update_replaces_fields_and_missing_is_not_found() {
        let conn = db::open_test();
        let group = groups::create(&conn, &group("Kredki")).unwrap();
        let created = create(&conn, &event(group.id, "2026-12-07")).unwrap();

        let mut changed = event(group.id, "2026-12-08");
        changed.kind = EventKind::Walk;
        changed.time_start = None;
        changed.time_end = None;
        let updated = update(&conn, created.id, &changed).unwrap();

        assert_eq!(updated.kind, EventKind::Walk);
        assert_eq!(updated.date_start, "2026-12-08");
        assert_eq!(updated.time_start, None);

        assert!(matches!(
            update(&conn, created.id + 100, &changed),
            Err(Error::NotFound)
        ));
    }

    #[test]
    fn update_moves_event_between_group_and_shared_scope() {
        let conn = db::open_test();
        let group = groups::create(&conn, &group("Kredki")).unwrap();
        let created = create(&conn, &event(group.id, "2026-12-07")).unwrap();

        let mut to_shared = shared_event("2026-12-08");
        to_shared.title = Some("Wspólny".to_string());
        let updated = update(&conn, created.id, &to_shared).unwrap();
        assert_eq!(updated.group_id, None);
        assert_eq!(updated.title.as_deref(), Some("Wspólny"));

        let to_group = event(group.id, "2026-12-09");
        let updated = update(&conn, created.id, &to_group).unwrap();
        assert_eq!(updated.group_id, Some(group.id));
        assert_eq!(updated.date_start, "2026-12-09");
    }

    #[test]
    fn delete_succeeds_and_missing_is_not_found() {
        let conn = db::open_test();
        let group = groups::create(&conn, &group("Kredki")).unwrap();
        let created = create(&conn, &event(group.id, "2026-12-07")).unwrap();

        delete(&conn, created.id).unwrap();
        assert!(matches!(get(&conn, created.id), Err(Error::NotFound)));
        assert!(matches!(delete(&conn, created.id), Err(Error::NotFound)));
    }

    #[test]
    fn list_narrows_to_group_and_date_range() {
        let conn = db::open_test();
        let a = groups::create(&conn, &group("Kredki")).unwrap();
        let b = groups::create(&conn, &group("Biedronki")).unwrap();
        create(&conn, &event(a.id, "2026-12-07")).unwrap();
        create(&conn, &event(a.id, "2026-12-09")).unwrap();
        create(&conn, &event(b.id, "2026-12-08")).unwrap();

        let in_a: Vec<String> = list(&conn, Some(a.id), "2026-12-01", "2026-12-31")
            .unwrap()
            .into_iter()
            .map(|event| event.date_start)
            .collect();
        assert_eq!(in_a, vec!["2026-12-07", "2026-12-09"]);

        // The range is inclusive on both ends.
        let one_day: Vec<String> = list(&conn, Some(a.id), "2026-12-09", "2026-12-09")
            .unwrap()
            .into_iter()
            .map(|event| event.date_start)
            .collect();
        assert_eq!(one_day, vec!["2026-12-09"]);

        assert_eq!(
            list(&conn, None, "2026-12-01", "2026-12-31").unwrap().len(),
            3
        );
    }

    #[test]
    fn list_group_includes_shared_but_not_other_groups() {
        let conn = db::open_test();
        let a = groups::create(&conn, &group("Kredki")).unwrap();
        let b = groups::create(&conn, &group("Biedronki")).unwrap();
        let own = create(&conn, &event(a.id, "2026-12-07")).unwrap();
        let shared = create(&conn, &shared_event("2026-12-07")).unwrap();
        create(&conn, &event(b.id, "2026-12-07")).unwrap();

        let listed = list(&conn, Some(a.id), "2026-12-01", "2026-12-31").unwrap();
        assert_eq!(listed.len(), 2);
        assert!(listed.iter().any(|event| event.id == own.id));
        assert!(listed.iter().any(|event| event.id == shared.id));
        assert!(!listed.iter().any(|event| event.group_id == Some(b.id)));

        assert_eq!(
            list(&conn, None, "2026-12-01", "2026-12-31").unwrap().len(),
            3
        );
    }

    #[test]
    fn list_rejects_malformed_range() {
        let conn = db::open_test();
        assert!(matches!(
            list(&conn, None, "2026-12-1", "2026-12-31"),
            Err(Error::InvalidDate(_))
        ));
    }
}
