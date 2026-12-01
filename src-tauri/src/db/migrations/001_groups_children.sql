-- 001: groups and children tables (M1)

CREATE TABLE groups
(
    id         INTEGER PRIMARY KEY,
    name       TEXT    NOT NULL,
    is_english INTEGER NOT NULL DEFAULT 1,
    is_own     INTEGER NOT NULL DEFAULT 0,
    note       TEXT,
    created_at TEXT    NOT NULL,
    updated_at TEXT    NOT NULL
);

CREATE TABLE children
(
    id         INTEGER PRIMARY KEY,
    group_id   INTEGER NOT NULL REFERENCES groups (id) ON DELETE RESTRICT,
    first_name TEXT    NOT NULL,
    last_name  TEXT,
    active     INTEGER NOT NULL DEFAULT 1,
    note       TEXT,
    created_at TEXT    NOT NULL,
    updated_at TEXT    NOT NULL
);

CREATE INDEX idx_children_group_id ON children (group_id);

-- At most one group can be flagged as the teacher's own group.
CREATE UNIQUE INDEX idx_groups_own ON groups (is_own) WHERE is_own = 1;
