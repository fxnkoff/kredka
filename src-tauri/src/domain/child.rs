use serde::{Deserialize, Serialize};

/// A child in a group. No birthdate by design; `active` toggles
/// whether the child currently attends the group.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Child {
    pub id: i64,
    pub group_id: i64,
    pub first_name: String,
    pub last_name: Option<String>,
    pub active: bool,
    pub note: Option<String>,
    /// ISO 8601 UTC, set by the core.
    pub created_at: String,
    /// ISO 8601 UTC, set by the core.
    pub updated_at: String,
}

/// Editable fields of a child, shared by create and update.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ChildInput {
    pub group_id: i64,
    pub first_name: String,
    pub last_name: Option<String>,
    pub active: bool,
    pub note: Option<String>,
}
