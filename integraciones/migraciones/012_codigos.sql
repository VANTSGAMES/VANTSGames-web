-- VANTS · Integraciones · códigos canjeables (créditos o insignias manuales).
-- Un canje por cuenta y código; usos_max limita el total. Los intentos fallidos limitan el abuso.
CREATE TABLE IF NOT EXISTS integ_codigos (
  codigo      TEXT PRIMARY KEY,
  tipo        TEXT NOT NULL,
  valor       TEXT NOT NULL,
  usos_max    INTEGER NOT NULL DEFAULT 1,
  usos        INTEGER NOT NULL DEFAULT 0,
  caduca      TEXT,
  activo      INTEGER NOT NULL DEFAULT 1,
  nota        TEXT,
  creado_por  TEXT,
  creado      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS integ_codigos_canjes (
  codigo      TEXT NOT NULL,
  auth0_sub   TEXT NOT NULL,
  recompensa  TEXT NOT NULL,
  creado      TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (codigo, auth0_sub)
);
CREATE INDEX IF NOT EXISTS idx_codigos_canjes_sub ON integ_codigos_canjes (auth0_sub, creado);
CREATE TABLE IF NOT EXISTS integ_codigos_intentos (
  auth0_sub   TEXT NOT NULL,
  creado      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_codigos_intentos_sub ON integ_codigos_intentos (auth0_sub, creado);
