//! Persistence for children: handwritten SQL over rusqlite.

use super::map_not_found;
use crate::domain::{Child, ChildInput};
use crate::error::{Error, Result};
use crate::time_util;
use rusqlite::{Connection, OptionalExtension, Row, params};

const CHILD_COLUMNS: &str =
    "id, group_id, first_name, last_name, active, note, created_at, updated_at";

fn row_to_child(row: &Row<'_>) -> rusqlite::Result<Child> {
    Ok(Child {
        id: row.get(0)?,
        group_id: row.get(1)?,
        first_name: row.get(2)?,
        last_name: row.get(3)?,
        active: row.get(4)?,
        note: row.get(5)?,
        created_at: row.get(6)?,
        updated_at: row.get(7)?,
    })
}

/// Lists children, optionally narrowed to one group, ordered by last
/// name then first name (case-insensitive).
pub fn list(conn: &Connection, group_id: Option<i64>) -> Result<Vec<Child>> {
    let mut stmt = conn.prepare_cached(&format!(
        "SELECT {CHILD_COLUMNS} FROM children
         WHERE (?1 IS NULL OR group_id = ?1)
         ORDER BY last_name COLLATE NOCASE, first_name COLLATE NOCASE"
    ))?;
    let children = stmt
        .query_map(params![group_id], row_to_child)?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(children)
}

pub fn get(conn: &Connection, id: i64) -> Result<Child> {
    conn.prepare_cached(&format!(
        "SELECT {CHILD_COLUMNS} FROM children WHERE id = ?1"
    ))?
    .query_row([id], row_to_child)
    .map_err(map_not_found)
}

/// Creates a child. The group must exist; the database-level foreign
/// key is the safety net, not the primary check.
pub fn create(conn: &Connection, input: &ChildInput) -> Result<Child> {
    ensure_group_exists(conn, input.group_id)?;
    let now = time_util::now_utc();
    conn.execute(
        "INSERT INTO children
             (group_id, first_name, last_name, active, note, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)",
        params![
            input.group_id,
            input.first_name,
            input.last_name,
            input.active,
            input.note,
            now
        ],
    )?;
    get(conn, conn.last_insert_rowid())
}

/// Replaces a child's editable fields, including a move to another
/// group.
pub fn update(conn: &Connection, id: i64, input: &ChildInput) -> Result<Child> {
    ensure_group_exists(conn, input.group_id)?;
    let changed = conn.execute(
        "UPDATE children
         SET group_id = ?2, first_name = ?3, last_name = ?4, active = ?5,
             note = ?6, updated_at = ?7
         WHERE id = ?1",
        params![
            id,
            input.group_id,
            input.first_name,
            input.last_name,
            input.active,
            input.note,
            time_util::now_utc()
        ],
    )?;
    if changed == 0 {
        return Err(Error::NotFound);
    }
    get(conn, id)
}

/// Permanently deletes a child. Attendance history is handled by the
/// `active` flag, not by deletion.
pub fn delete(conn: &Connection, id: i64) -> Result<()> {
    let changed = conn.execute("DELETE FROM children WHERE id = ?1", [id])?;
    if changed == 0 {
        return Err(Error::NotFound);
    }
    Ok(())
}

fn ensure_group_exists(conn: &Connection, group_id: i64) -> Result<()> {
    let exists: Option<i64> = conn
        .query_row("SELECT id FROM groups WHERE id = ?1", [group_id], |row| {
            row.get(0)
        })
        .optional()?;
    if exists.is_none() {
        return Err(Error::InvalidGroupId(group_id));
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

    fn child(group_id: i64, first: &str, last: &str) -> ChildInput {
        ChildInput {
            group_id,
            first_name: first.to_string(),
            last_name: Some(last.to_string()),
            active: true,
            note: None,
        }
    }

    #[test]
    fn create_child_with_unknown_group_fails() {
        let conn = db::open_test();
        assert!(matches!(
            create(&conn, &child(999, "Ala", "Nowak")),
            Err(Error::InvalidGroupId(999))
        ));
    }

    #[test]
    fn list_narrows_to_group_and_orders_by_name() {
        let conn = db::open_test();
        let a = groups::create(&conn, &group("Kredki")).unwrap();
        let b = groups::create(&conn, &group("Biedronki")).unwrap();
        create(&conn, &child(a.id, "Basia", "Wrobel")).unwrap();
        create(&conn, &child(a.id, "Adam", "Nowak")).unwrap();
        create(&conn, &child(b.id, "Celina", "Kowalska")).unwrap();

        let in_a: Vec<String> = list(&conn, Some(a.id))
            .unwrap()
            .into_iter()
            .map(|child| child.first_name)
            .collect();
        assert_eq!(in_a, vec!["Adam", "Basia"]);

        assert_eq!(list(&conn, None).unwrap().len(), 3);
    }

    #[test]
    fn update_moves_child_between_groups_and_toggles_active() {
        let conn = db::open_test();
        let a = groups::create(&conn, &group("Kredki")).unwrap();
        let b = groups::create(&conn, &group("Biedronki")).unwrap();
        let created = create(&conn, &child(a.id, "Ala", "Nowak")).unwrap();

        let mut moved = child(b.id, "Ala", "Nowak");
        moved.active = false;
        let updated = update(&conn, created.id, &moved).unwrap();

        assert_eq!(updated.group_id, b.id);
        assert!(!updated.active);
    }

    #[test]
    fn update_missing_child_is_not_found() {
        let conn = db::open_test();
        let a = groups::create(&conn, &group("Kredki")).unwrap();
        assert!(matches!(
            update(&conn, 1, &child(a.id, "Ala", "Nowak")),
            Err(Error::NotFound)
        ));
    }

    #[test]
    fn delete_child_succeeds_and_missing_is_not_found() {
        let conn = db::open_test();
        let a = groups::create(&conn, &group("Kredki")).unwrap();
        let created = create(&conn, &child(a.id, "Ala", "Nowak")).unwrap();

        delete(&conn, created.id).unwrap();
        assert!(matches!(get(&conn, created.id), Err(Error::NotFound)));
        assert!(matches!(delete(&conn, created.id), Err(Error::NotFound)));
    }
}
