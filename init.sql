-- agentBoard schema. Apply once to ~/.agentboard/agentboard.db.
-- Re-running on an existing DB is a no-op due to IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS tickets (
  id            TEXT PRIMARY KEY,
  title         TEXT NOT NULL,
  -- state has NO CHECK constraint: the set of states is user-configurable in
  -- ~/.agentboard/config.json, so validation lives at the app layer (the server
  -- and MCP build a Zod enum from config.states and reject off-set writes).
  state         TEXT NOT NULL DEFAULT 'backlog',
  -- priority: 0 = P0 (urgent), 1 = P1 (high), 2 = P2 (normal/default), 3 = P3 (eventual)
  -- Tickets are auto-ordered by priority ASC, updated_at DESC across all views.
  priority      INTEGER NOT NULL DEFAULT 2 CHECK (priority IN (0, 1, 2, 3)),
  labels        TEXT,                              -- free-form, comma-separated tags
  type          TEXT,                              -- optional free-form (feature/fix/chore/...)
  effort        TEXT CHECK (effort IS NULL OR effort IN ('xs','s','m','l','xl')),
  branch        TEXT,
  pr_url        TEXT,
  retrospective TEXT,
  body          TEXT NOT NULL DEFAULT '',
  created_at    INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at    INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_tickets_state ON tickets(state);
CREATE INDEX IF NOT EXISTS idx_tickets_updated ON tickets(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_tickets_priority ON tickets(priority ASC, updated_at DESC);

CREATE TABLE IF NOT EXISTS comments (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id  TEXT NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  body       TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_comments_ticket ON comments(ticket_id, created_at);

CREATE TRIGGER IF NOT EXISTS tickets_updated_at AFTER UPDATE ON tickets
BEGIN
  UPDATE tickets SET updated_at = unixepoch() WHERE id = NEW.id;
END;

CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT OR IGNORE INTO meta (key, value) VALUES ('next_id', '1');
