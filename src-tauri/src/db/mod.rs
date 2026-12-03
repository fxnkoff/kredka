mod migrations;

use rusqlite::Connection;
use std::path::Path;

/// Opens (or creates) the Kredka SQLite database, applies connection pragmas
/// and brings the schema up to date.
pub fn open(path: &Path) -> rusqlite::Result<Connection> {
    let mut conn = Connection::open(path)?;
    conn.busy_timeout(std::time::Duration::from_millis(5_000))?;
    conn.pragma_update(None, "foreign_keys", "ON")?;
    conn.pragma_update(None, "journal_mode", "WAL")?;
    conn.pragma_update(None, "synchronous", "NORMAL")?;
    migrations::migrate(&mut conn)?;
    Ok(conn)
}

/// Schema version tracked via PRAGMA user_version.
pub fn schema_version(conn: &Connection) -> rusqlite::Result<u32> {
    conn.query_row("PRAGMA user_version", [], |row| row.get(0))
}

pub fn sqlite_version(conn: &Connection) -> rusqlite::Result<String> {
    conn.query_row("SELECT sqlite_version()", [], |row| row.get(0))
}

/// Opens an isolated in-memory database for integration tests: the same
/// foreign-key enforcement and schema as `open`, without WAL pragmas
/// (in-memory databases ignore WAL).
#[cfg(test)]
pub(crate) fn open_test() -> Connection {
    let mut conn = Connection::open_in_memory().expect("open in-memory database");
    conn.busy_timeout(std::time::Duration::from_millis(5_000))
        .expect("set busy_timeout");
    conn.pragma_update(None, "foreign_keys", "ON")
        .expect("enable foreign_keys");
    migrations::migrate(&mut conn).expect("apply migrations");
    conn
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn opens_with_wal_normal_synchronous_and_schema_v2() {
        let path = std::env::temp_dir().join(format!("kredka-test-{}.sqlite", std::process::id()));
        let conn = open(&path).unwrap();

        let mode: String = conn
            .query_row("PRAGMA journal_mode", [], |r| r.get(0))
            .unwrap();
        assert_eq!(mode.to_lowercase(), "wal");

        let sync: i64 = conn
            .query_row("PRAGMA synchronous", [], |r| r.get(0))
            .unwrap();
        assert_eq!(sync, 1); // 1 = NORMAL

        let busy: i64 = conn
            .query_row("PRAGMA busy_timeout", [], |r| r.get(0))
            .unwrap();
        assert_eq!(busy, 5_000);

        let foreign_keys: i64 = conn
            .query_row("PRAGMA foreign_keys", [], |r| r.get(0))
            .unwrap();
        assert_eq!(foreign_keys, 1);

        assert_eq!(schema_version(&conn).unwrap(), 2);

        let _ = std::fs::remove_file(&path);
        let _ = std::fs::remove_file(path.with_extension("sqlite-wal"));
        let _ = std::fs::remove_file(path.with_extension("sqlite-shm"));
    }
}
