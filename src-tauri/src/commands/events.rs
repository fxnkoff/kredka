//! IPC commands for planner events.

use tauri::State;

use crate::domain::{Event, EventInput};
use crate::error::Error;
use crate::repo;
use crate::AppState;

#[tauri::command(rename_all = "snake_case")]
pub fn event_list(
    state: State<'_, AppState>,
    group_id: Option<i64>,
    from: String,
    to: String,
) -> Result<Vec<Event>, Error> {
    let conn = state.db.lock().map_err(|_| Error::Poisoned)?;
    repo::events::list(&conn, group_id, &from, &to)
}

#[tauri::command(rename_all = "snake_case")]
pub fn event_create(state: State<'_, AppState>, input: EventInput) -> Result<Event, Error> {
    let conn = state.db.lock().map_err(|_| Error::Poisoned)?;
    // Normalization at the IPC boundary: the UI sends plain strings,
    // the core stores trimmed values and NULL instead of empty text.
    repo::events::create(&conn, &input.normalized())
}

#[tauri::command(rename_all = "snake_case")]
pub fn event_update(
    state: State<'_, AppState>,
    id: i64,
    input: EventInput,
) -> Result<Event, Error> {
    let conn = state.db.lock().map_err(|_| Error::Poisoned)?;
    repo::events::update(&conn, id, &input.normalized())
}

#[tauri::command(rename_all = "snake_case")]
pub fn event_delete(state: State<'_, AppState>, id: i64) -> Result<(), Error> {
    let conn = state.db.lock().map_err(|_| Error::Poisoned)?;
    repo::events::delete(&conn, id)
}
