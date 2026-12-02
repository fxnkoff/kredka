//! Domain types for Kredka: pure data, no rusqlite or Tauri imports.
//! Kept dependency-free so domain logic stays fast to test.

pub mod child;
pub mod group;

pub use child::{Child, ChildInput};
pub use group::{Group, GroupInput};
