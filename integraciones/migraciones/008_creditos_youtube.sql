-- vants-integraciones · créditos de usuario y publicación en YouTube. Idempotente.
-- Saldo de créditos por cuenta (tope según plan) y racha del bono diario.
CREATE TABLE IF NOT EXISTS integ_creditos (
  auth0_sub TEXT PRIMARY KEY,
  saldo INTEGER NOT NULL DEFAULT 0,
  ultimo_bono TEXT,            -- fecha UTC (YYYY-MM-DD) del último bono diario
  racha INTEGER NOT NULL DEFAULT 0,
  actualizado TEXT NOT NULL DEFAULT (datetime('now'))
);
-- Historial de movimientos (bono, gasto, reembolso).
CREATE TABLE IF NOT EXISTS integ_creditos_mov (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  auth0_sub TEXT NOT NULL,
  delta INTEGER NOT NULL,
  motivo TEXT NOT NULL,
  ref TEXT,
  creado TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_integ_creditos_mov_sub ON integ_creditos_mov (auth0_sub, id);
-- Canal de YouTube vinculado por OAuth (refresh token cifrado con AES-GCM).
CREATE TABLE IF NOT EXISTS integ_youtube (
  auth0_sub TEXT PRIMARY KEY,
  canal_id TEXT,
  canal_titulo TEXT,
  refresh_cifrado TEXT NOT NULL,
  scope TEXT,
  conectado TEXT NOT NULL DEFAULT (datetime('now'))
);
-- Clips publicados en YouTube desde VANTS.
CREATE TABLE IF NOT EXISTS integ_youtube_subidas (
  id TEXT PRIMARY KEY,
  auth0_sub TEXT NOT NULL,
  clip_id TEXT NOT NULL,
  video_id TEXT,
  titulo TEXT,
  privacidad TEXT,
  estado TEXT NOT NULL,
  creado TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_integ_yt_subidas_sub ON integ_youtube_subidas (auth0_sub, creado);
