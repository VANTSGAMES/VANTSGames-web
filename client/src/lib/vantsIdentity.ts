/**
 * Helpers puros para la sesión first-party VANTS Identity (/auth/*) en producción (https://vants.cc).
 */

const VANTS_IDENTITY_HOSTS = new Set(["vants.cc", "www.vants.cc"]);

const NON_VANTS_PREVIEW_SUFFIXES = [".run.app", ".firebaseapp.com", ".web.app"];

/**
 * Determina si el entorno actual debe iniciar sesión con Google mediante VANTS Identity
 * first-party (/auth/google/start + /auth/refresh + cookie HttpOnly) en lugar de Firebase popup.
 */
export function shouldUseVantsIdentity(hostname?: string | null, authEnabledFlag?: string | null): boolean {
  const host = String(hostname || "").trim().toLowerCase();
  if (!host) return false;
  if (VANTS_IDENTITY_HOSTS.has(host)) return true;
  if (
    authEnabledFlag === "1" &&
    host !== "localhost" &&
    host !== "127.0.0.1" &&
    !NON_VANTS_PREVIEW_SUFFIXES.some((suffix) => host.endsWith(suffix))
  ) {
    return true;
  }
  return false;
}

/**
 * Normaliza la ruta de retorno tras el callback OAuth (/auth/google/callback).
 * Evita redirecciones abiertas y devuelve /perfil desde páginas de entrada.
 */
export function safeAuthReturnTo(raw?: string | null): string {
  const trimmed = String(raw || "").trim();
  if (!trimmed || !trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\") || /[\r\n]/.test(trimmed)) {
    return "/perfil";
  }
  const cleanPath = trimmed.split("?")[0].replace(/\/+$/, "") || "/";
  if (cleanPath === "/" || cleanPath === "/entrar" || cleanPath === "/registro" || cleanPath === "/recuperar") {
    return "/perfil";
  }
  return trimmed.slice(0, 200);
}

/** Construye la URL first-party que inicia el flujo Google OIDC PKCE en VANTS Identity. */
export function buildGoogleStartUrl(returnTo?: string | null, authOrigin = ""): string {
  const base = String(authOrigin || "").trim().replace(/\/+$/, "");
  const next = safeAuthReturnTo(returnTo);
  return `${base}/auth/google/start?returnTo=${encodeURIComponent(next)}`;
}

/** Construye la URL first-party que inicia el inicio de sesión con Discord en VANTS Identity. */
export function buildDiscordStartUrl(returnTo?: string | null, authOrigin = ""): string {
  const base = String(authOrigin || "").trim().replace(/\/+$/, "");
  const next = safeAuthReturnTo(returnTo);
  return `${base}/auth/discord/start?returnTo=${encodeURIComponent(next)}`;
}

/** Construye la URL first-party que inicia el inicio de sesión con Steam OpenID 2.0 en VANTS Identity. */
export function buildSteamStartUrl(returnTo?: string | null, authOrigin = ""): string {
  const base = String(authOrigin || "").trim().replace(/\/+$/, "");
  const next = safeAuthReturnTo(returnTo);
  return `${base}/auth/steam/start?returnTo=${encodeURIComponent(next)}`;
}

/** Traduce los códigos `?auth_error=` del callback /auth/google/callback a mensajes legibles. */
export function formatVantsAuthError(code?: string | null): string | null {
  const c = String(code || "").trim();
  if (!c) return null;
  if (c === "discord_cancelado") {
    return "Se canceló el inicio de sesión con Discord antes de completarlo.";
  }
  if (c === "intercambio_discord" || c === "discord_usuario" || c === "discord_error") {
    return "No se pudo validar tu cuenta con Discord. Inténtalo de nuevo en unos segundos.";
  }
  if (c === "discord_no_configurado") {
    return "El inicio de sesión con Discord está temporalmente no disponible. Inténtalo más tarde.";
  }
  if (c === "steam_cancelado") {
    return "Se canceló el inicio de sesión con Steam antes de completarlo.";
  }
  if (c === "steam_invalido" || c === "steam_no_verificado") {
    return "No se pudo validar tu cuenta con Steam. Inténtalo de nuevo en unos segundos.";
  }
  if (c === "steam_no_configurado") {
    return "El inicio de sesión con Steam está temporalmente no disponible. Inténtalo más tarde.";
  }
  if (c === "access_denied") {
    return "Se canceló el inicio de sesión con Google antes de completarlo.";
  }
  if (c === "estado_invalido" || c === "estado_mismatch" || c === "estado_expirado") {
    return "La solicitud de inicio de sesión expiró o las cookies están bloqueadas. Inténtalo de nuevo.";
  }
  if (c === "intercambio_google" || c === "sin_id_token" || c === "id_token_invalido") {
    return "No se pudo validar tu cuenta con Google. Inténtalo de nuevo en unos segundos.";
  }
  if (c === "google_email_no_verificado") {
    return "Tu cuenta de Google debe tener el correo verificado para iniciar sesión en VANTS.";
  }
  if (c === "vants_auth_no_configurado") {
    return "El inicio de sesión con Google está temporalmente no disponible. Inténtalo más tarde.";
  }
  return `No se pudo completar el inicio de sesión con Google (${c}).`;
}
