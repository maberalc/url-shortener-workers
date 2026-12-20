CREATE TABLE IF NOT EXISTS links (
	code TEXT PRIMARY KEY COLLATE BINARY,
	url TEXT NOT NULL,
	expires_at TEXT,
	created_at TEXT NOT NULL,
	updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS links_created_at_idx ON links (created_at DESC);
