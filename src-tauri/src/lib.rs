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
    let builder = tauri::Builder::default().plugin(tauri_plugin_opener::init());

    // WebdriverIO execute/mocking plugin for E2E tests. Compiled in every
    // build so its capability manifest resolves, but registered only in
    // debug builds: release binaries expose no test surface.
    #[cfg(debug_assertions)]
    let builder = builder.plugin(tauri_plugin_wdio::init());

    builder
        .setup(|app| {
            // Debug builds honor KREDKA_TEST_DATA_DIR so E2E runs against an
            // isolated throwaway database instead of the real one.
            #[cfg(debug_assertions)]
            let dir = match std::env::var_os("KREDKA_TEST_DATA_DIR") {
                Some(dir) => std::path::PathBuf::from(dir),
                None => app.path().app_data_dir()?,
            };
            #[cfg(not(debug_assertions))]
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
            commands::day_notes::day_note_list,
            commands::day_notes::day_note_set,
            commands::events::event_create,
            commands::events::event_delete,
            commands::events::event_list,
            commands::events::event_update,
            commands::groups::group_create,
            commands::groups::group_delete,
            commands::groups::group_list,
            commands::groups::group_mark_own,
            commands::groups::group_update,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
