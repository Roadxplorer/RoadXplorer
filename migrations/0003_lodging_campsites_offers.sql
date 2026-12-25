PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS campsites (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  normalized_name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('camping', 'camperplaats', 'hotel', 'bnb', 'vakantiehuis', 'overig')),
  lat REAL NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lon REAL NOT NULL CHECK (lon BETWEEN -180 AND 180),
  address TEXT,
  city TEXT,
  region TEXT,
  country_code TEXT,
  website TEXT,
  source TEXT NOT NULL CHECK (source IN ('tradetracker', 'osm', 'manual')),
  source_id TEXT,
  osm_type TEXT,
  osm_id TEXT,
  description TEXT,
  image_url TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_campsites_lat_lon ON campsites(lat, lon);
CREATE INDEX IF NOT EXISTS idx_campsites_lon ON campsites(lon);
CREATE INDEX IF NOT EXISTS idx_campsites_type ON campsites(type);
CREATE UNIQUE INDEX IF NOT EXISTS idx_campsites_source ON campsites(source, source_id) WHERE source_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS affiliate_offers (
  id TEXT PRIMARY KEY,
  campsite_id TEXT NOT NULL REFERENCES campsites(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'tradetracker',
  campaign_id TEXT,
  product_id TEXT,
  offer_name TEXT,
  affiliate_url TEXT NOT NULL,
  price REAL,
  currency TEXT,
  image_url TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  last_seen_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (provider, campaign_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_offers_campsite ON affiliate_offers(campsite_id, active);
CREATE INDEX IF NOT EXISTS idx_offers_campaign ON affiliate_offers(campaign_id, active);

CREATE TABLE IF NOT EXISTS osm_bbox_cache (
  bbox_key TEXT PRIMARY KEY,
  fetched_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  result_count INTEGER NOT NULL DEFAULT 0
);
