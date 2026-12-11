-- VANTS · Integraciones · recompensas automáticas en créditos (torneos y clips).
-- La clave única impide abonar dos veces el mismo logro.
CREATE TABLE IF NOT EXISTS integ_recompensas (
  clave      TEXT PRIMARY KEY,
  auth0_sub  TEXT NOT NULL,
  motivo     TEXT NOT NULL,
  creditos   INTEGER NOT NULL,
  ref        TEXT,
  creado     TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_recompensas_sub ON integ_recompensas (auth0_sub, creado);
