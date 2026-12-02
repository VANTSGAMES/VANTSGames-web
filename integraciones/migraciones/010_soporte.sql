-- VANTS · Integraciones · consultas de soporte enviadas desde vants.cc/perfil/soporte.
-- Cada una se publica en el canal de staff de Discord (discord_channels 'staff').
CREATE TABLE IF NOT EXISTS integ_soporte (
  id          TEXT PRIMARY KEY,
  auth0_sub   TEXT NOT NULL,
  nick        TEXT,
  categoria   TEXT NOT NULL,
  asunto      TEXT NOT NULL,
  mensaje     TEXT NOT NULL,
  estado      TEXT NOT NULL DEFAULT 'abierta',
  discord_msg TEXT,
  creado      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS integ_soporte_sub ON integ_soporte (auth0_sub, creado);
