mod commands;
mod db;
pub mod domain;
pub mod error;
pub mod repo;
pub mod time_util;

use std::sync::Mutex;
use tauri::Manager;

pub struct AppState {
    pub db: Mutex<rusqlite::Connection>,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            let conn = db::open(&dir.join("kredka.sqlite"))?;
            app.manage(AppState {
                db: Mutex::new(conn),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::db_version,
            commands::children::child_create,
            commands::children::child_delete,
            commands::children::child_list,
            commands::children::child_update,
            commands::groups::group_create,
            commands::groups::group_delete,
            commands::groups::group_list,
            commands::groups::group_mark_own,
            commands::groups::group_update,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
