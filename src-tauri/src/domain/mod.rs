//! Domain types for Kredka: pure data, no rusqlite or Tauri imports.
//! Kept dependency-free so domain logic stays fast to test.

pub mod child;
pub mod day_note;
pub mod event;
pub mod group;
pub mod school_year;

pub use child::{Child, ChildInput};
pub use day_note::{DayNote, DayNoteInput, DayNoteScope};
pub use event::{Event, EventInput, EventKind};
pub use group::{Group, GroupInput};
pub use school_year::{SchoolYear, SchoolYearInput};
