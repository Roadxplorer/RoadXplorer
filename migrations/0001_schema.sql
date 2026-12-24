PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS trips (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  token_enc TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('personal', 'shared')),
  share_role TEXT NOT NULL DEFAULT 'edit' CHECK (share_role IN ('edit', 'view')),
  share_paid INTEGER NOT NULL DEFAULT 0,
  user_id TEXT,
  bestemming TEXT NOT NULL DEFAULT '',
  plan_data TEXT NOT NULL DEFAULT '{}',
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  expires_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_trips_expires_at ON trips(expires_at);
CREATE INDEX IF NOT EXISTS idx_trips_bestemming ON trips(bestemming);
CREATE INDEX IF NOT EXISTS idx_trips_updated_at ON trips(updated_at);

CREATE TABLE IF NOT EXISTS trip_owner_emails (
  email TEXT NOT NULL,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (email, trip_id)
);

CREATE INDEX IF NOT EXISTS idx_owner_trip ON trip_owner_emails(trip_id);

CREATE TABLE IF NOT EXISTS trip_chat (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  bericht_id TEXT NOT NULL,
  by_name TEXT NOT NULL,
  tekst TEXT NOT NULL,
  at TEXT NOT NULL,
  UNIQUE (trip_id, bericht_id)
);

CREATE INDEX IF NOT EXISTS idx_chat_trip_at ON trip_chat(trip_id, at);

CREATE TABLE IF NOT EXISTS media_cache (
  cache_key TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS geo_cache (
  query_key TEXT PRIMARY KEY,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS landen (
  code TEXT PRIMARY KEY,
  naam TEXT NOT NULL,
  vlag TEXT,
  regio TEXT,
  actief INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS seizoenswaarschuwingen (
  land_code TEXT NOT NULL REFERENCES landen(code) ON DELETE CASCADE,
  label TEXT NOT NULL,
  start_maand INTEGER CHECK (start_maand IS NULL OR (start_maand >= 1 AND start_maand <= 12)),
  eind_maand INTEGER CHECK (eind_maand IS NULL OR (eind_maand >= 1 AND eind_maand <= 12)),
  waarschuwing TEXT NOT NULL,
  sortering INTEGER NOT NULL,
  bron TEXT NOT NULL DEFAULT 'handmatig_aangeleverd',
  bijgewerkt_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (land_code, sortering)
);

CREATE INDEX IF NOT EXISTS idx_seizoen_land ON seizoenswaarschuwingen(land_code, sortering);

CREATE TABLE IF NOT EXISTS voorbeeldreizen (
  land TEXT PRIMARY KEY,
  plan_data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS destination_stats (
  land TEXT PRIMARY KEY,
  aantal INTEGER NOT NULL DEFAULT 0,
  dagen_totaal INTEGER NOT NULL DEFAULT 0,
  stops_totaal INTEGER NOT NULL DEFAULT 0,
  tags_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);
