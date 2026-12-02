//! Repository layer: hand-written SQL over rusqlite, returning domain
//! types and typed errors.

pub mod children;
pub mod groups;

use crate::error::Error;

/// Maps rusqlite's "no rows" error to the domain NotFound error.
fn map_not_found(err: rusqlite::Error) -> Error {
    match err {
        rusqlite::Error::QueryReturnedNoRows => Error::NotFound,
        other => Error::Database(other),
    }
}
