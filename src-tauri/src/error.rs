//! Core error type. Commands surface these as structured errors,
//! never as bare strings.

use std::fmt;

/// Errors raised by the core domain and repository layers.
#[derive(Debug)]
pub enum Error {
    /// The requested record does not exist.
    NotFound,
    /// The group still has children, so it cannot be deleted.
    GroupHasChildren(i64),
    /// Another group is already flagged as the teacher's own group.
    OwnGroupAlreadyExists,
    /// The referenced group does not exist.
    InvalidGroupId(i64),
    /// A database-level failure we do not model explicitly.
    Database(rusqlite::Error),
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Error::NotFound => write!(f, "record not found"),
            Error::GroupHasChildren(id) => write!(f, "group {id} still has children"),
            Error::OwnGroupAlreadyExists => write!(f, "another group is already marked as own"),
            Error::InvalidGroupId(id) => write!(f, "group {id} does not exist"),
            Error::Database(err) => write!(f, "database error: {err}"),
        }
    }
}

impl std::error::Error for Error {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            Error::Database(err) => Some(err),
            _ => None,
        }
    }
}

impl From<rusqlite::Error> for Error {
    fn from(err: rusqlite::Error) -> Self {
        Error::Database(err)
    }
}

/// Convenience alias used across the core.
pub type Result<T> = std::result::Result<T, Error>;
