-- VANTS · Integraciones · propuestas de marcas enviadas desde vants.cc/patrocinadores.
-- Cada una se publica en el canal de marcas de Discord (discord_channels 'marcas').
CREATE TABLE IF NOT EXISTS integ_marcas (
  id          TEXT PRIMARY KEY,
  empresa     TEXT NOT NULL,
  contacto    TEXT NOT NULL,
  email       TEXT NOT NULL,
  web         TEXT,
  tipo        TEXT NOT NULL,
  nivel       TEXT,
  mensaje     TEXT NOT NULL,
  ip_hash     TEXT,
  estado      TEXT NOT NULL DEFAULT 'nueva',
  discord_msg TEXT,
  creado      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS integ_marcas_ip ON integ_marcas (ip_hash, creado);
