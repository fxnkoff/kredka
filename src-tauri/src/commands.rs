use serde::Serialize;
use tauri::State;

use crate::AppState;

#[derive(Serialize)]
pub struct DbVersionInfo {
    pub schema_version: u32,
    pub sqlite_version: String,
}

#[tauri::command]
pub fn db_version(state: State<'_, AppState>) -> Result<DbVersionInfo, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    Ok(DbVersionInfo {
        schema_version: crate::db::schema_version(&conn).map_err(|e| e.to_string())?,
        sqlite_version: crate::db::sqlite_version(&conn).map_err(|e| e.to_string())?,
    })
}
