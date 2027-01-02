-- 004: require canonical event times and remove the walk kind (M3.1.1)
-- Rebuild events because SQLite constraints are enforced by the table definition.
-- Invalid legacy rows abort the surrounding migration transaction.

CREATE TABLE events_new
(
    id         INTEGER PRIMARY KEY,
    group_id   INTEGER REFERENCES groups (id) ON DELETE RESTRICT,
    kind       TEXT    NOT NULL CHECK (kind IN ('lesson', 'meal', 'nap', 'break', 'other')),
    title      TEXT,
    date_start TEXT    NOT NULL,
    time_start TEXT    NOT NULL,
    time_end   TEXT    NOT NULL,
    rrule      TEXT,
    is_english INTEGER NOT NULL DEFAULT 0,
    note       TEXT,
    created_at TEXT    NOT NULL,
    updated_at TEXT    NOT NULL
);

INSERT INTO events_new
    (id, group_id, kind, title, date_start, time_start, time_end, rrule,
     is_english, note, created_at, updated_at)
SELECT
    id, group_id, kind, title, date_start, time_start, time_end, rrule,
    is_english, note, created_at, updated_at
FROM events;

DROP TABLE events;
ALTER TABLE events_new RENAME TO events;

CREATE INDEX idx_events_group_date ON events (group_id, date_start);
CREATE INDEX idx_events_date ON events (date_start);
