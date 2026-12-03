//! IPC commands for day notes.

use tauri::State;

use crate::domain::{DayNote, DayNoteInput};
use crate::error::Error;
use crate::repo;
use crate::AppState;

#[tauri::command(rename_all = "snake_case")]
pub fn day_note_set(state: State<'_, AppState>, input: DayNoteInput) -> Result<(), Error> {
    let conn = state.db.lock().map_err(|_| Error::Poisoned)?;
    // Normalization at the IPC boundary: blank content becomes None
    // and removes the note instead of storing an empty row.
    repo::day_notes::set(&conn, &input.normalized())
}

#[tauri::command(rename_all = "snake_case")]
pub fn day_note_list(
    state: State<'_, AppState>,
    group_id: Option<i64>,
    from: String,
    to: String,
) -> Result<Vec<DayNote>, Error> {
    let conn = state.db.lock().map_err(|_| Error::Poisoned)?;
    repo::day_notes::list(&conn, group_id, &from, &to)
}
