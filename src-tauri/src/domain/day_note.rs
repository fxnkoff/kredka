use serde::{Deserialize, Serialize};

use crate::error::{Error, Result};
use crate::time_util;

/// Which kind of daily note a row holds. The snake_case serialization
/// matches the values of the database CHECK constraint.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum DayNoteScope {
    Theme,
    English,
}

impl DayNoteScope {
    /// The value stored in the `scope` column.
    pub fn as_str(self) -> &'static str {
        match self {
            DayNoteScope::Theme => "theme",
            DayNoteScope::English => "english",
        }
    }

    /// Inverse of `as_str`; only corrupt data reaches the error path.
    pub fn parse(value: &str) -> Result<Self> {
        match value {
            "theme" => Ok(DayNoteScope::Theme),
            "english" => Ok(DayNoteScope::English),
            other => Err(Error::InvalidScope(other.to_string())),
        }
    }
}

/// A note attached to a group and a day: the day's theme or the English
/// lesson note. The domain exposes one content field; storage splits
/// it into per-scope columns.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DayNote {
    pub id: i64,
    pub group_id: i64,
    /// ISO date the note is attached to.
    pub date: String,
    pub scope: DayNoteScope,
    pub content: String,
    /// ISO 8601 UTC, set by the core.
    pub created_at: String,
    /// ISO 8601 UTC, set by the core.
    pub updated_at: String,
}

/// Editable fields of a day note, used by the upsert. `None` content
/// removes the note: a note without text has no reason to exist.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DayNoteInput {
    pub group_id: i64,
    pub date: String,
    pub scope: DayNoteScope,
    pub content: Option<String>,
}

impl DayNoteInput {
    /// Validates what the database cannot express: the ISO date.
    pub fn validate(&self) -> Result<()> {
        time_util::parse_date(&self.date).ok_or_else(|| Error::InvalidDate(self.date.clone()))?;
        Ok(())
    }

    /// Normalization applied at the IPC boundary: blank content means
    /// "no note", so it becomes None and the caller removes the row.
    pub fn normalized(mut self) -> Self {
        if let Some(content) = &self.content {
            let trimmed = content.trim().to_string();
            self.content = (!trimmed.is_empty()).then_some(trimmed);
        }
        self
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scope_strings_roundtrip() {
        assert_eq!(DayNoteScope::Theme.as_str(), "theme");
        assert_eq!(DayNoteScope::English.as_str(), "english");
        assert_eq!(DayNoteScope::parse("theme").unwrap(), DayNoteScope::Theme);
        assert_eq!(
            DayNoteScope::parse("english").unwrap(),
            DayNoteScope::English
        );
        assert!(matches!(
            DayNoteScope::parse("holiday"),
            Err(Error::InvalidScope(value)) if value == "holiday"
        ));
    }

    #[test]
    fn validation_rejects_bad_date() {
        let input = DayNoteInput {
            group_id: 1,
            date: "2026-12-7".to_string(),
            scope: DayNoteScope::Theme,
            content: Some("Zima".to_string()),
        };
        assert!(matches!(input.validate(), Err(Error::InvalidDate(_))));
    }

    #[test]
    fn normalized_treats_blank_content_as_removal() {
        let blank = DayNoteInput {
            group_id: 1,
            date: "2026-12-07".to_string(),
            scope: DayNoteScope::Theme,
            content: Some("  ".to_string()),
        };

        let filled = DayNoteInput {
            content: Some(" Zima w przedszkolu ".to_string()),
            ..blank.clone()
        };
        assert_eq!(
            filled.normalized().content,
            Some("Zima w przedszkolu".to_string())
        );

        assert_eq!(blank.normalized().content, None);
    }
}
