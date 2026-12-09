export const COOKIE_CONSENT_KEY = "vants_cookie_consent_v1";
export const COOKIE_SETTINGS_EVENT = "vants:open-cookie-settings";

export interface CookiePrefs {
  essential: true;
  preferences: boolean;
  analytics: boolean;
  updatedAt: string;
}

export const DEFAULT_COOKIE_PREFS: CookiePrefs = {
  essential: true,
  preferences: true,
  analytics: true,
  updatedAt: "",
};

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function getStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage !== undefined) return storage;
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** Lee las preferencias guardadas de cookies/privacidad, o devuelve null si el usuario aún no ha elegido. */
export function readCookieConsent(storage?: StorageLike | null): CookiePrefs | null {
  const s = getStorage(storage);
  if (!s) return null;
  try {
    const raw = s.getItem(COOKIE_CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CookiePrefs> | null;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      essential: true,
      preferences: Boolean(parsed.preferences),
      analytics: Boolean(parsed.analytics),
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
    };
  } catch {
    return null;
  }
}

/** Aplica el consentimiento a Google Consent Mode v2 (Google Tag Gateway /lxic). */
export function applyGoogleConsent(
  prefs: Pick<CookiePrefs, "preferences" | "analytics">,
  target?: { dataLayer?: unknown[] },
): void {
  const host = target ?? (typeof window !== "undefined" ? (window as unknown as { dataLayer?: unknown[] }) : null);
  if (!host) return;
  if (!Array.isArray(host.dataLayer)) host.dataLayer = [];
  const update = {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: prefs.analytics ? "granted" : "denied",
    functionality_storage: prefs.preferences ? "granted" : "denied",
    personalization_storage: prefs.preferences ? "granted" : "denied",
    security_storage: "granted",
  };
  host.dataLayer.push(["consent", "update", update]);
}

/** Guarda las preferencias del usuario y sincroniza Consent Mode. */
export function saveCookieConsent(
  next: Pick<CookiePrefs, "preferences" | "analytics">,
  storage?: StorageLike | null,
  target?: { dataLayer?: unknown[] },
): CookiePrefs {
  const saved: CookiePrefs = {
    essential: true,
    preferences: Boolean(next.preferences),
    analytics: Boolean(next.analytics),
    updatedAt: new Date().toISOString(),
  };
  const s = getStorage(storage);
  if (s) {
    try {
      s.setItem(COOKIE_CONSENT_KEY, JSON.stringify(saved));
    } catch {
      /* sin almacenamiento local */
    }
  }
  applyGoogleConsent(saved, target);
  return saved;
}

/** Abre el modal de Configuración de cookies desde cualquier botón (ej. pie de página). */
export function openCookieSettings(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(COOKIE_SETTINGS_EVENT));
}
