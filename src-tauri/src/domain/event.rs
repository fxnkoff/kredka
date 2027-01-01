use serde::{Deserialize, Serialize};

use crate::error::{Error, Result};
use crate::time_util;

/// The kinds of entries a plan can hold. The snake_case serialization
/// matches the values of the database CHECK constraint.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum EventKind {
    Lesson,
    Meal,
    Nap,
    Walk,
    Break,
    Other,
}

impl EventKind {
    /// The value stored in the `kind` column.
    pub fn as_str(self) -> &'static str {
        match self {
            EventKind::Lesson => "lesson",
            EventKind::Meal => "meal",
            EventKind::Nap => "nap",
            EventKind::Walk => "walk",
            EventKind::Break => "break",
            EventKind::Other => "other",
        }
    }

    /// Inverse of `as_str`; only corrupt data reaches the error path.
    pub fn parse(value: &str) -> Result<Self> {
        match value {
            "lesson" => Ok(EventKind::Lesson),
            "meal" => Ok(EventKind::Meal),
            "nap" => Ok(EventKind::Nap),
            "walk" => Ok(EventKind::Walk),
            "break" => Ok(EventKind::Break),
            "other" => Ok(EventKind::Other),
            other => Err(Error::InvalidKind(other.to_string())),
        }
    }
}

/// A calendar entry. `rrule` exists only in storage in M2 (always NULL);
/// the domain grows it in M3 together with recurrence semantics.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Event {
    pub id: i64,
    /// `None` marks an explicitly shared entry; `Some(id)` belongs to a group.
    pub group_id: Option<i64>,
    pub kind: EventKind,
    /// Empty titles are stored as NULL; the UI substitutes a kind label.
    pub title: Option<String>,
    /// ISO date the entry starts on.
    pub date_start: String,
    /// 24-hour HH:MM; None when the entry has no specific time.
    pub time_start: Option<String>,
    pub time_end: Option<String>,
    pub is_english: bool,
    pub note: Option<String>,
    /// ISO 8601 UTC, set by the core.
    pub created_at: String,
    /// ISO 8601 UTC, set by the core.
    pub updated_at: String,
}

/// Editable fields of an entry, shared by create and update.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct EventInput {
    /// `None` explicitly selects a shared entry. No kind is shared by default.
    /// The custom deserializer keeps the field required while allowing null.
    #[serde(deserialize_with = "deserialize_group_id")]
    pub group_id: Option<i64>,
    pub kind: EventKind,
    pub title: Option<String>,
    pub date_start: String,
    pub time_start: Option<String>,
    pub time_end: Option<String>,
    pub is_english: bool,
    pub note: Option<String>,
}

/// Deserializes a required but nullable group id. Without this helper Serde
/// would treat a missing field like an explicit null and silently share it.
fn deserialize_group_id<'de, D>(deserializer: D) -> std::result::Result<Option<i64>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    Option::<i64>::deserialize(deserializer)
}

impl EventInput {
    /// Validates what the database cannot express: ISO dates and a
    /// coherent HH:MM pair. Time ranges cannot cross midnight.
    pub fn validate(&self) -> Result<()> {
        time_util::parse_date(&self.date_start)
            .ok_or_else(|| Error::InvalidDate(self.date_start.clone()))?;
        match (&self.time_start, &self.time_end) {
            (Some(start), Some(end)) => {
                let start_min = time_util::parse_time(start)
                    .ok_or_else(|| Error::InvalidTime(start.clone()))?;
                let end_min =
                    time_util::parse_time(end).ok_or_else(|| Error::InvalidTime(end.clone()))?;
                if end_min <= start_min {
                    return Err(Error::InvalidTimeRange);
                }
            }
            (None, None) => {}
            (Some(_), None) | (None, Some(_)) => return Err(Error::IncompleteTime),
        }
        Ok(())
    }

    /// Normalization applied at the IPC boundary: the UI sends plain
    /// strings, the core stores trimmed values and NULL instead of
    /// empty text.
    pub fn normalized(mut self) -> Self {
        normalize_text(&mut self.title);
        normalize_text(&mut self.note);
        self
    }
}

/// Trims the value; empty results become None.
fn normalize_text(value: &mut Option<String>) {
    if let Some(text) = value {
        let trimmed = text.trim().to_string();
        *value = (!trimmed.is_empty()).then_some(trimmed);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input(date_start: &str) -> EventInput {
        EventInput {
            group_id: Some(1),
            kind: EventKind::Lesson,
            title: None,
            date_start: date_start.to_string(),
            time_start: None,
            time_end: None,
            is_english: false,
            note: None,
        }
    }

    #[test]
    fn kind_strings_roundtrip() {
        for kind in [
            EventKind::Lesson,
            EventKind::Meal,
            EventKind::Nap,
            EventKind::Walk,
            EventKind::Break,
            EventKind::Other,
        ] {
            assert_eq!(EventKind::parse(kind.as_str()).unwrap(), kind);
        }
        assert!(matches!(
            EventKind::parse("trip"),
            Err(Error::InvalidKind(value)) if value == "trip"
        ));
    }

    #[test]
    fn kind_serializes_as_snake_case() {
        assert_eq!(
            serde_json::to_value(EventKind::Break).unwrap(),
            serde_json::json!("break")
        );
        let kind: EventKind = serde_json::from_value(serde_json::json!("lesson")).unwrap();
        assert_eq!(kind, EventKind::Lesson);
    }

    #[test]
    fn group_id_is_required_but_nullable() {
        let grouped = input("2026-12-07");
        let grouped_json = serde_json::to_value(&grouped).unwrap();
        assert_eq!(grouped_json["group_id"], serde_json::json!(1));
        let decoded: EventInput = serde_json::from_value(grouped_json.clone()).unwrap();
        assert_eq!(decoded.group_id, Some(1));

        let mut shared = input("2026-12-07");
        shared.group_id = None;
        let shared_json = serde_json::to_value(&shared).unwrap();
        assert_eq!(shared_json["group_id"], serde_json::json!(null));
        let decoded: EventInput = serde_json::from_value(shared_json).unwrap();
        assert_eq!(decoded.group_id, None);

        let mut missing = grouped_json;
        missing.as_object_mut().unwrap().remove("group_id");
        assert!(serde_json::from_value::<EventInput>(missing).is_err());
    }

    #[test]
    fn validation_accepts_wellformed_input() {
        // No times at all is fine (e.g. a placeholder entry).
        assert!(input("2026-12-07").validate().is_ok());

        // A same-day time range is fine.
        let mut with_times = input("2026-12-07");
        with_times.time_start = Some("09:00".to_string());
        with_times.time_end = Some("10:15".to_string());
        assert!(with_times.validate().is_ok());
    }

    #[test]
    fn validation_rejects_bad_dates_times_and_ranges() {
        assert!(matches!(
            input("2026-02-30").validate(),
            Err(Error::InvalidDate(_))
        ));
        assert!(matches!(
            input("2026-12-7").validate(),
            Err(Error::InvalidDate(_))
        ));

        let mut bad_time = input("2026-12-07");
        bad_time.time_start = Some("9:00".to_string());
        bad_time.time_end = Some("10:00".to_string());
        assert!(matches!(bad_time.validate(), Err(Error::InvalidTime(_))));

        let mut incomplete = input("2026-12-07");
        incomplete.time_start = Some("09:00".to_string());
        assert!(matches!(incomplete.validate(), Err(Error::IncompleteTime)));

        let mut reversed = input("2026-12-07");
        reversed.time_start = Some("10:00".to_string());
        reversed.time_end = Some("09:00".to_string());
        assert!(matches!(reversed.validate(), Err(Error::InvalidTimeRange)));

        let mut midnight = input("2026-12-07");
        midnight.time_start = Some("23:00".to_string());
        midnight.time_end = Some("00:30".to_string());
        assert!(matches!(midnight.validate(), Err(Error::InvalidTimeRange)));
    }

    #[test]
    fn normalized_drops_empty_strings_and_trims() {
        let mut messy = input("2026-12-07");
        messy.title = Some("   ".to_string());
        messy.note = Some("  (plastyka) ".to_string());
        let clean = messy.normalized();
        assert_eq!(clean.title, None);
        assert_eq!(clean.note, Some("(plastyka)".to_string()));
    }
}
