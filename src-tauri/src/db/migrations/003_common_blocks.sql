-- 003: shared planner events (M3.1)
-- SQLite cannot alter a column's NOT NULL constraint in place, so rebuild
-- events while preserving ids, values and the group foreign key.

ALTER TABLE events RENAME TO events_old;

CREATE TABLE events
(
    id         INTEGER PRIMARY KEY,
    group_id   INTEGER REFERENCES groups (id) ON DELETE RESTRICT,
    kind       TEXT    NOT NULL CHECK (kind IN ('lesson', 'meal', 'nap', 'walk', 'break', 'other')),
    title      TEXT,
    date_start TEXT    NOT NULL,
    time_start TEXT,
    time_end   TEXT,
    rrule      TEXT,
    is_english INTEGER NOT NULL DEFAULT 0,
    note       TEXT,
    created_at TEXT    NOT NULL,
    updated_at TEXT    NOT NULL
);

INSERT INTO events
    (id, group_id, kind, title, date_start, time_start, time_end, rrule,
     is_english, note, created_at, updated_at)
SELECT
    id, group_id, kind, title, date_start, time_start, time_end, rrule,
    is_english, note, created_at, updated_at
FROM events_old;

DROP TABLE events_old;

CREATE INDEX idx_events_group_date ON events (group_id, date_start);
CREATE INDEX idx_events_date ON events (date_start);
