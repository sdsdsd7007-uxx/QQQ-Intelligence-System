-- Local SQLite schema for S03 -> S04 bridge. No worker or network is started.
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS schema_migrations (
 version TEXT PRIMARY KEY,
 applied_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS bridge_transfers (
 transfer_id INTEGER PRIMARY KEY AUTOINCREMENT,
 signal_id TEXT NOT NULL UNIQUE,
 source_version TEXT NOT NULL,
 destination_version TEXT NOT NULL,
 evidence_kind TEXT NOT NULL CHECK (evidence_kind IN ('OBSERVATION','FACT','INFERENCE','HYPOTHESIS','SCENARIO','FORECAST')),
 relevance REAL NOT NULL CHECK (relevance >= 0.0 AND relevance <= 1.0),
 confidence REAL NOT NULL CHECK (confidence >= 0.0 AND confidence <= 1.0),
 payload_json TEXT NOT NULL,
 payload_sha256 TEXT NOT NULL CHECK (length(payload_sha256) = 64),
 created_at TEXT NOT NULL,
 status TEXT NOT NULL CHECK (status IN ('QUEUED_FOR_REVIEW','ACCEPTED_FOR_ANALYSIS','REJECTED','CONFLICT'))
);
CREATE INDEX IF NOT EXISTS idx_bridge_transfers_status_created ON bridge_transfers(status, created_at);
INSERT OR IGNORE INTO schema_migrations(version, applied_at)
VALUES ('1', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
