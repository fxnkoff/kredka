//! Persistence for school years: handwritten SQL over rusqlite.
//! Years are created, edited and archived by hand; nothing here is
//! automatic (no IPC commands in M2, the UI arrives in M3).

use super::map_not_found;
use crate::domain::{SchoolYear, SchoolYearInput};
use crate::error::{Error, Result};
use crate::time_util;
use rusqlite::{params, Connection, Row};

const YEAR_COLUMNS: &str = "id, name, start, end, archived, created_at, updated_at";

fn row_to_school_year(row: &Row<'_>) -> rusqlite::Result<SchoolYear> {
    Ok(SchoolYear {
        id: row.get(0)?,
        name: row.get(1)?,
        start: row.get(2)?,
        end: row.get(3)?,
        archived: row.get(4)?,
        created_at: row.get(5)?,
        updated_at: row.get(6)?,
    })
}

/// Lists school years: active ones first, newest start first.
pub fn list(conn: &Connection) -> Result<Vec<SchoolYear>> {
    let mut stmt = conn.prepare_cached(&format!(
        "SELECT {YEAR_COLUMNS} FROM school_years ORDER BY archived, start DESC"
    ))?;
    let years = stmt
        .query_map([], row_to_school_year)?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(years)
}

pub fn get(conn: &Connection, id: i64) -> Result<SchoolYear> {
    conn.prepare_cached(&format!(
        "SELECT {YEAR_COLUMNS} FROM school_years WHERE id = ?1"
    ))?
    .query_row([id], row_to_school_year)
    .map_err(map_not_found)
}

/// Creates a school year after domain validation.
pub fn create(conn: &Connection, input: &SchoolYearInput) -> Result<SchoolYear> {
    input.validate()?;
    let now = time_util::now_utc();
    conn.execute(
        "INSERT INTO school_years (name, start, end, archived, created_at, updated_at)
         VALUES (?1, ?2, ?3, 0, ?4, ?4)",
        params![input.name, input.start, input.end, now],
    )?;
    get(conn, conn.last_insert_rowid())
}

/// Replaces a school year's editable fields; the archived flag is
/// managed separately by `set_archived`.
pub fn update(conn: &Connection, id: i64, input: &SchoolYearInput) -> Result<SchoolYear> {
    input.validate()?;
    let changed = conn.execute(
        "UPDATE school_years
         SET name = ?2, start = ?3, end = ?4, updated_at = ?5
         WHERE id = ?1",
        params![id, input.name, input.start, input.end, time_util::now_utc()],
    )?;
    if changed == 0 {
        return Err(Error::NotFound);
    }
    get(conn, id)
}

/// Archives or unarchives a school year; archiving is always a manual
/// decision by the teacher, never a date-triggered transition.
pub fn set_archived(conn: &Connection, id: i64, archived: bool) -> Result<SchoolYear> {
    let changed = conn.execute(
        "UPDATE school_years SET archived = ?2, updated_at = ?3 WHERE id = ?1",
        params![id, archived, time_util::now_utc()],
    )?;
    if changed == 0 {
        return Err(Error::NotFound);
    }
    get(conn, id)
}

/// Permanently deletes a school year.
pub fn delete(conn: &Connection, id: i64) -> Result<()> {
    let changed = conn.execute("DELETE FROM school_years WHERE id = ?1", [id])?;
    if changed == 0 {
        return Err(Error::NotFound);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db;

    fn year(name: &str, start: &str, end: &str) -> SchoolYearInput {
        SchoolYearInput {
            name: name.to_string(),
            start: start.to_string(),
            end: end.to_string(),
        }
    }

    #[test]
    fn create_and_get_roundtrip() {
        let conn = db::open_test();
        let created = create(&conn, &year("2026/2027", "2026-09-01", "2027-06-30")).unwrap();
        assert_eq!(created.name, "2026/2027");
        assert_eq!(created.start, "2026-09-01");
        assert_eq!(created.end, "2027-06-30");
        assert!(!created.archived);
        assert_eq!(get(&conn, created.id).unwrap(), created);
    }

    #[test]
    fn create_rejects_invalid_range() {
        let conn = db::open_test();
        assert!(matches!(
            create(&conn, &year("2026/2027", "2027-06-30", "2026-09-01")),
            Err(Error::InvalidSchoolYearRange)
        ));
    }

    #[test]
    fn update_replaces_fields_and_missing_is_not_found() {
        let conn = db::open_test();
        let created = create(&conn, &year("2026/2027", "2026-09-01", "2027-06-30")).unwrap();

        let updated = update(
            &conn,
            created.id,
            &year("2026/2027 poprawiony", "2026-09-07", "2027-06-25"),
        )
        .unwrap();
        assert_eq!(updated.name, "2026/2027 poprawiony");
        assert_eq!(updated.start, "2026-09-07");

        assert!(matches!(
            update(
                &conn,
                created.id + 100,
                &year("2027/2028", "2027-09-01", "2028-06-30")
            ),
            Err(Error::NotFound)
        ));
    }

    #[test]
    fn archive_keeps_active_years_first() {
        let conn = db::open_test();
        let old = create(&conn, &year("2025/2026", "2025-09-01", "2026-06-30")).unwrap();
        create(&conn, &year("2026/2027", "2026-09-01", "2027-06-30")).unwrap();

        let archived = set_archived(&conn, old.id, true).unwrap();
        assert!(archived.archived);

        let names: Vec<String> = list(&conn)
            .unwrap()
            .into_iter()
            .map(|year| year.name)
            .collect();
        assert_eq!(names, vec!["2026/2027", "2025/2026"]);
    }

    #[test]
    fn delete_succeeds_and_missing_is_not_found() {
        let conn = db::open_test();
        let created = create(&conn, &year("2026/2027", "2026-09-01", "2027-06-30")).unwrap();

        delete(&conn, created.id).unwrap();
        assert!(matches!(get(&conn, created.id), Err(Error::NotFound)));
        assert!(matches!(delete(&conn, created.id), Err(Error::NotFound)));
    }
}
