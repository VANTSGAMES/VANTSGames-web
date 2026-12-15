/**
 * Configuración centralizada de Google Cloud (semiotic-ion-508913-r1)
 * y orígenes de Cloudflare Workers alineada con VANTSGAMES/vantsgames-web.
 *
 * Nunca almacena secretos ni API keys; solo identificadores públicos y
 * resolución de rutas entre producción (vants.cc) y vista previa local.
 */

export const DEFAULT_GCP_PROJECT_ID = "semiotic-ion-508913-r1";
export const DEFAULT_GCP_PROJECT_NUMBER = "238603325169";
export const DEFAULT_GOOGLE_OAUTH_CLIENT_ID =
  "238603325169-k1kv9sd18gj09skun2570etpdnnkqj5b.apps.googleusercontent.com";

export const DEFAULT_SITE_URL = "https://vants.cc";
/** Integraciones y funciones se sirven desde el dominio oficial único: vants.cc/int/* y vants.cc/fn/*. */
export const DEFAULT_INT_ORIGIN = "https://vants.cc/int";
export const DEFAULT_FN_ORIGIN = "https://vants.cc";

const COMMUNITY_WORKER_ROUTE_RE =
  /^\/api\/community\/(events|lfg|forum|missions|voting|polls|pickem)(\/|\?|$)/;

export function normalizeOrigin(raw: string | undefined | null, fallback: string): string {
  const trimmed = (raw || "").trim().replace(/\/+$/, "");
  return trimmed || fallback;
}

export function resolveGcpProjectId(envValue?: string | null): string {
  const trimmed = (envValue || "").trim();
  return trimmed || DEFAULT_GCP_PROJECT_ID;
}

export function resolveGoogleOAuthClientId(envValue?: string | null): string {
  const trimmed = (envValue || "").trim();
  return trimmed || DEFAULT_GOOGLE_OAUTH_CLIENT_ID;
}

export function resolveIntegrationsOrigin(envValue?: string | null): string {
  return normalizeOrigin(envValue, DEFAULT_INT_ORIGIN);
}

/**
 * En producción sobre Cloudflare Workers (AUTH_ENABLED = true), /api/pro/*
 * se resuelve contra vants.cc/int/pro/*. En desarrollo/preview usa Express local.
 */
export function resolveProApiUrl(
  path: string,
  authEnabled: boolean,
  intOrigin: string = DEFAULT_INT_ORIGIN,
): string {
  if (authEnabled && path.startsWith("/api/pro/")) {
    return normalizeOrigin(intOrigin, DEFAULT_INT_ORIGIN) + path.slice(4);
  }
  return path;
}

/**
 * En producción sobre Cloudflare Workers (AUTH_ENABLED = true), las 5 fases
 * de Comunidad (/api/community/*) se resuelven contra vants-integraciones (vants.cc/int).
 * En desarrollo/preview se mantienen relativas al servidor Express local.
 */
export function resolveCommunityApiUrl(
  path: string,
  authEnabled: boolean,
  intOrigin: string = DEFAULT_INT_ORIGIN,
): string {
  if (authEnabled && COMMUNITY_WORKER_ROUTE_RE.test(path)) {
    return normalizeOrigin(intOrigin, DEFAULT_INT_ORIGIN) + path.slice(4);
  }
  return path;
}
