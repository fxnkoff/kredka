use serde::{Deserialize, Serialize};

use crate::error::{Error, Result};
use crate::time_util;

/// A manually managed school year, e.g. "2026/2027". Nothing about years
/// is automatic: the teacher creates and archives them herself, so no
/// IPC commands are exposed in M2 yet.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct SchoolYear {
    pub id: i64,
    pub name: String,
    /// ISO date of the first day.
    pub start: String,
    /// ISO date of the last day (inclusive).
    pub end: String,
    pub archived: bool,
    /// ISO 8601 UTC, set by the core.
    pub created_at: String,
    /// ISO 8601 UTC, set by the core.
    pub updated_at: String,
}

/// Editable fields of a school year, shared by create and update.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct SchoolYearInput {
    pub name: String,
    pub start: String,
    pub end: String,
}

impl SchoolYearInput {
    /// Validates what the database cannot express: a non-empty name,
    /// ISO dates and an end strictly after the start.
    pub fn validate(&self) -> Result<()> {
        if self.name.trim().is_empty() {
            return Err(Error::EmptyName);
        }
        let start = time_util::parse_date(&self.start)
            .ok_or_else(|| Error::InvalidDate(self.start.clone()))?;
        let end =
            time_util::parse_date(&self.end).ok_or_else(|| Error::InvalidDate(self.end.clone()))?;
        if end <= start {
            return Err(Error::InvalidSchoolYearRange);
        }
        Ok(())
    }

    /// Normalization applied at the IPC boundary: trims the name.
    pub fn normalized(mut self) -> Self {
        self.name = self.name.trim().to_string();
        self
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input(name: &str, start: &str, end: &str) -> SchoolYearInput {
        SchoolYearInput {
            name: name.to_string(),
            start: start.to_string(),
            end: end.to_string(),
        }
    }

    #[test]
    fn validation_accepts_a_school_year() {
        let year = input("2026/2027", "2026-09-01", "2027-06-30");
        assert!(year.validate().is_ok());
        assert!(year.normalized().validate().is_ok());
    }

    #[test]
    fn validation_rejects_empty_name_bad_dates_and_bad_range() {
        assert!(matches!(
            input("   ", "2026-09-01", "2027-06-30").validate(),
            Err(Error::EmptyName)
        ));
        assert!(matches!(
            input("2026/2027", "2026-09-1", "2027-06-30").validate(),
            Err(Error::InvalidDate(_))
        ));
        assert!(matches!(
            input("2026/2027", "2026-09-01", "2026-09-01").validate(),
            Err(Error::InvalidSchoolYearRange)
        ));
        assert!(matches!(
            input("2026/2027", "2027-06-30", "2026-09-01").validate(),
            Err(Error::InvalidSchoolYearRange)
        ));
    }
}
