//! IPC commands for children.

use tauri::State;

use crate::AppState;
use crate::domain::{Child, ChildInput};
use crate::error::Error;
use crate::repo;

#[tauri::command(rename_all = "snake_case")]
pub fn child_list(state: State<'_, AppState>, group_id: Option<i64>) -> Result<Vec<Child>, Error> {
    let conn = state.db.lock().map_err(|_| Error::Poisoned)?;
    repo::children::list(&conn, group_id)
}

#[tauri::command(rename_all = "snake_case")]
pub fn child_create(state: State<'_, AppState>, input: ChildInput) -> Result<Child, Error> {
    let conn = state.db.lock().map_err(|_| Error::Poisoned)?;
    repo::children::create(&conn, &input)
}

#[tauri::command(rename_all = "snake_case")]
pub fn child_update(
    state: State<'_, AppState>,
    id: i64,
    input: ChildInput,
) -> Result<Child, Error> {
    let conn = state.db.lock().map_err(|_| Error::Poisoned)?;
    repo::children::update(&conn, id, &input)
}

#[tauri::command(rename_all = "snake_case")]
pub fn child_delete(state: State<'_, AppState>, id: i64) -> Result<(), Error> {
    let conn = state.db.lock().map_err(|_| Error::Poisoned)?;
    repo::children::delete(&conn, id)
}
