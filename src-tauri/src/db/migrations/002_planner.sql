-- 002: planner core tables (M2): events, day notes, school years

CREATE TABLE events
(
    id         INTEGER PRIMARY KEY,
    group_id   INTEGER NOT NULL REFERENCES groups (id) ON DELETE RESTRICT,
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

CREATE TABLE day_notes
(
    id         INTEGER PRIMARY KEY,
    group_id   INTEGER NOT NULL REFERENCES groups (id) ON DELETE RESTRICT,
    date       TEXT    NOT NULL,
    scope      TEXT    NOT NULL DEFAULT 'theme' CHECK (scope IN ('theme', 'english')),
    theme      TEXT,
    note       TEXT,
    created_at TEXT    NOT NULL,
    updated_at TEXT    NOT NULL,
    UNIQUE (group_id, date, scope)
);

CREATE TABLE school_years
(
    id         INTEGER PRIMARY KEY,
    name       TEXT    NOT NULL UNIQUE,
    start      TEXT    NOT NULL,
    end        TEXT    NOT NULL,
    archived   INTEGER NOT NULL DEFAULT 0,
    created_at TEXT    NOT NULL,
    updated_at TEXT    NOT NULL
);

CREATE INDEX idx_events_group_date ON events (group_id, date_start);
CREATE INDEX idx_events_date ON events (date_start);
