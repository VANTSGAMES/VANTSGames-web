-- VANTS · Integraciones · VALORANT desde ValoTracker: rango y región según los
-- roles que ValoTracker asigna en el Discord de VANTS. Clave = Discord ID; la web
-- lo cruza con la cuenta de VANTS que tiene ese Discord vinculado.
CREATE TABLE IF NOT EXISTS integ_valotracker (
  discord_id TEXT PRIMARY KEY,
  tier_id    INTEGER,
  division   INTEGER,
  region     TEXT,
  fuera      INTEGER NOT NULL DEFAULT 0,
  visto      TEXT NOT NULL,
  cambiado   TEXT
);
CREATE INDEX IF NOT EXISTS integ_valotracker_tier ON integ_valotracker (tier_id);
