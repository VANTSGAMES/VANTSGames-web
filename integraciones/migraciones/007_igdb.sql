-- Migración 007: Caché centralizado de IGDB API v4 en Cloudflare D1 (vants-db)
CREATE TABLE IF NOT EXISTS igdb_games_cache (
  igdb_id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  cover_image_id TEXT,
  cover_url TEXT,
  banner_url TEXT,
  platforms_json TEXT,
  genres_json TEXT,
  first_release_date INTEGER,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_igdb_games_name ON igdb_games_cache(name);
CREATE INDEX IF NOT EXISTS idx_igdb_games_slug ON igdb_games_cache(slug);
