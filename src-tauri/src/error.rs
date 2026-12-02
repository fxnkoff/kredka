//! Core error type. Commands surface these as structured errors,
//! never as bare strings.

use serde::Serialize;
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
    /// The shared database mutex is poisoned after a panic.
    Poisoned,
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Error::NotFound => write!(f, "record not found"),
            Error::GroupHasChildren(id) => write!(f, "group {id} still has children"),
            Error::OwnGroupAlreadyExists => write!(f, "another group is already marked as own"),
            Error::InvalidGroupId(id) => write!(f, "group {id} does not exist"),
            Error::Database(err) => write!(f, "database error: {err}"),
            Error::Poisoned => write!(f, "database lock is poisoned"),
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

/// Serializes the error across IPC as `{ code, message }` so the UI can
/// branch on the kind of failure instead of parsing text.
impl Serialize for Error {
    fn serialize<S>(&self, serializer: S) -> std::result::Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        use serde::ser::SerializeStruct;
        let code = match self {
            Error::NotFound => "not_found",
            Error::GroupHasChildren(_) => "group_has_children",
            Error::OwnGroupAlreadyExists => "own_group_already_exists",
            Error::InvalidGroupId(_) => "invalid_group_id",
            Error::Database(_) => "database",
            Error::Poisoned => "poisoned",
        };
        let mut state = serializer.serialize_struct("Error", 2)?;
        state.serialize_field("code", code)?;
        state.serialize_field("message", &self.to_string())?;
        state.end()
    }
}

/// Convenience alias used across the core.
pub type Result<T> = std::result::Result<T, Error>;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serializes_to_code_and_message() {
        let json = serde_json::to_value(Error::GroupHasChildren(7)).unwrap();
        assert_eq!(json["code"], "group_has_children");
        assert_eq!(json["message"], "group 7 still has children");

        let json = serde_json::to_value(Error::NotFound).unwrap();
        assert_eq!(json["code"], "not_found");
        assert_eq!(json["message"], "record not found");
    }
}
