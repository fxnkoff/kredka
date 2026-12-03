//! Tauri commands: a thin layer over the core, serializing domain
//! payloads and typed errors across IPC.

pub mod children;
pub mod day_notes;
pub mod events;
pub mod groups;

use serde::Serialize;
use tauri::State;

use crate::AppState;
use crate::db;
use crate::error::Error;

#[derive(Serialize)]
pub struct DbVersionInfo {
    pub schema_version: u32,
    pub sqlite_version: String,
}

#[tauri::command(rename_all = "snake_case")]
pub fn db_version(state: State<'_, AppState>) -> Result<DbVersionInfo, Error> {
    let conn = state.db.lock().map_err(|_| Error::Poisoned)?;
    Ok(DbVersionInfo {
        schema_version: db::schema_version(&conn)?,
        sqlite_version: db::sqlite_version(&conn)?,
    })
}
