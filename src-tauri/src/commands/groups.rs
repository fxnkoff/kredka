//! IPC commands for groups.

use tauri::State;

use crate::AppState;
use crate::domain::{Group, GroupInput};
use crate::error::Error;
use crate::repo;

#[tauri::command(rename_all = "snake_case")]
pub fn group_list(state: State<'_, AppState>) -> Result<Vec<Group>, Error> {
    let conn = state.db.lock().map_err(|_| Error::Poisoned)?;
    repo::groups::list(&conn)
}

#[tauri::command(rename_all = "snake_case")]
pub fn group_create(state: State<'_, AppState>, input: GroupInput) -> Result<Group, Error> {
    let conn = state.db.lock().map_err(|_| Error::Poisoned)?;
    repo::groups::create(&conn, &input)
}

#[tauri::command(rename_all = "snake_case")]
pub fn group_update(
    state: State<'_, AppState>,
    id: i64,
    input: GroupInput,
) -> Result<Group, Error> {
    let conn = state.db.lock().map_err(|_| Error::Poisoned)?;
    repo::groups::update(&conn, id, &input)
}

#[tauri::command(rename_all = "snake_case")]
pub fn group_delete(state: State<'_, AppState>, id: i64) -> Result<(), Error> {
    let conn = state.db.lock().map_err(|_| Error::Poisoned)?;
    repo::groups::delete(&conn, id)
}

#[tauri::command(rename_all = "snake_case")]
pub fn group_mark_own(state: State<'_, AppState>, id: i64) -> Result<(), Error> {
    let mut conn = state.db.lock().map_err(|_| Error::Poisoned)?;
    repo::groups::mark_own(&mut conn, id)
}
