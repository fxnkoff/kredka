//! Repository layer: handwritten SQL over rusqlite, returning domain
//! types and typed errors.

pub mod children;
pub mod day_notes;
pub mod events;
pub mod groups;
pub mod school_years;

use crate::error::{Error, Result};
use crate::time_util;
use rusqlite::{Connection, OptionalExtension};

/// Maps rusqlite's "no rows" error to the domain NotFound error.
fn map_not_found(err: rusqlite::Error) -> Error {
    match err {
        rusqlite::Error::QueryReturnedNoRows => Error::NotFound,
        other => Error::Database(other),
    }
}

/// Guards writes that reference a group. The database-level foreign
/// key is the safety net, not the primary check.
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

/// Guards list ranges: both ends must be real ISO dates.
fn ensure_date_range(from: &str, to: &str) -> Result<()> {
    time_util::parse_date(from).ok_or_else(|| Error::InvalidDate(from.to_string()))?;
    time_util::parse_date(to).ok_or_else(|| Error::InvalidDate(to.to_string()))?;
    Ok(())
}
