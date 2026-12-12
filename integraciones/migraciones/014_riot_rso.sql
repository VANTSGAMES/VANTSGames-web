-- VANTS · Integraciones · «Iniciar sesión con Riot» (RSO) para VALORANT.
-- Estado de un solo uso (10 min) que une la vuelta de Riot con la cuenta de VANTS.
CREATE TABLE IF NOT EXISTS integ_riot_rso (
  state     TEXT PRIMARY KEY,
  auth0_sub TEXT NOT NULL,
  creado    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_riot_puuid ON integ_riot (puuid);
