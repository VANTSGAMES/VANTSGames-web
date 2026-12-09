/**
 * Metadatos de identidad del jugador: país/bandera (ISO 3166-1 alpha-2)
 * y fecha de registro ("día en que se unió a VANTS").
 */

export interface CountryOption {
  code: string;
  name: string;
  emoji: string;
}

export const COUNTRIES: readonly CountryOption[] = [
  { code: "VE", name: "Venezuela", emoji: "🇻🇪" },
  { code: "CO", name: "Colombia", emoji: "🇨🇴" },
  { code: "MX", name: "México", emoji: "🇲🇽" },
  { code: "AR", name: "Argentina", emoji: "🇦🇷" },
  { code: "CL", name: "Chile", emoji: "🇨🇱" },
  { code: "PE", name: "Perú", emoji: "🇵🇪" },
  { code: "EC", name: "Ecuador", emoji: "🇪🇨" },
  { code: "BO", name: "Bolivia", emoji: "🇧🇴" },
  { code: "PY", name: "Paraguay", emoji: "🇵🇾" },
  { code: "UY", name: "Uruguay", emoji: "🇺🇾" },
  { code: "BR", name: "Brasil", emoji: "🇧🇷" },
  { code: "PA", name: "Panamá", emoji: "🇵🇦" },
  { code: "CR", name: "Costa Rica", emoji: "🇨🇷" },
  { code: "DO", name: "República Dominicana", emoji: "🇩🇴" },
  { code: "GT", name: "Guatemala", emoji: "🇬🇹" },
  { code: "HN", name: "Honduras", emoji: "🇭🇳" },
  { code: "SV", name: "El Salvador", emoji: "🇸🇻" },
  { code: "NI", name: "Nicaragua", emoji: "🇳🇮" },
  { code: "PR", name: "Puerto Rico", emoji: "🇵🇷" },
  { code: "CU", name: "Cuba", emoji: "🇨🇺" },
  { code: "ES", name: "España", emoji: "🇪🇸" },
  { code: "US", name: "Estados Unidos", emoji: "🇺🇸" },
  { code: "CA", name: "Canadá", emoji: "🇨🇦" },
  { code: "PT", name: "Portugal", emoji: "🇵🇹" },
] as const;

export const DEFAULT_COUNTRY_CODE = "VE";

const COUNTRY_MAP = new Map<string, CountryOption>(
  COUNTRIES.map((c) => [c.code, c]),
);

const STORAGE_COUNTRY_PREFIX = "vants_player_country_";
const STORAGE_JOINED_PREFIX = "vants_player_joined_";
const STORAGE_BANNER_PREFIX = "vants_player_banner_";

const BANNER_FILE_RE = /^image\/(png|jpeg|jpg|pjpeg|webp|gif|avif|bmp)$/;
const BANNER_EXT_RE = /\.(png|jpe?g|jfif|webp|gif|avif|bmp)$/i;

export function isValidBannerFile(file: { type?: string; name?: string }): boolean {
  if (file.type && BANNER_FILE_RE.test(file.type)) return true;
  if (!file.type && file.name && BANNER_EXT_RE.test(file.name)) return true;
  return false;
}

/**
 * Lee una imagen elegida desde el escritorio y la recorta a formato banner 1200×400 (WEBP/JPEG)
 * devolviendo un data URL listo para vista previa y guardado sin necesidad de URL externa.
 */
export async function imagenBanner(file: File): Promise<string> {
  if (!isValidBannerFile(file)) {
    throw Object.assign(new Error("imagen_invalida"), { code: "imagen_invalida" });
  }
  const datos = await new Promise<string>((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => ko(r.error);
    r.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((ok, ko) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => ko(Object.assign(new Error("imagen_invalida"), { code: "imagen_invalida" }));
    i.src = datos;
  });

  const targetW = 1200;
  const targetH = 400;
  const targetRatio = targetW / targetH;
  const srcW = img.naturalWidth || targetW;
  const srcH = img.naturalHeight || targetH;
  const srcRatio = srcW / srcH;

  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;
  if (srcRatio > targetRatio) {
    sw = srcH * targetRatio;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / targetRatio;
    sy = (srcH - sh) / 2;
  }

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return datos;
  ctx.drawImage(img, sx, sy, sw, sh);
  const webp = canvas.toDataURL("image/webp", 0.84);
  return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.84);
}

export function getSavedPlayerBanner(uid: string | null | undefined): string | null {
  if (!uid || typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(STORAGE_BANNER_PREFIX + uid) || null;
  } catch {
    return null;
  }
}

export function savePlayerBanner(uid: string | null | undefined, banner: string | null): void {
  if (!uid || typeof window === "undefined") return;
  try {
    const key = STORAGE_BANNER_PREFIX + uid;
    if (banner) window.localStorage.setItem(key, banner);
    else window.localStorage.removeItem(key);
  } catch {
    // ignore storage quota errors
  }
}

/** Normaliza códigos ISO-2 (ej. "ve", "VE", "es-VE" -> "VE"). */
export function normalizeCountryCode(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(trimmed)) return trimmed;
  const localeMatch = trimmed.match(/[-_]([A-Z]{2})$/);
  if (localeMatch) return localeMatch[1];
  const byName = COUNTRIES.find((c) => c.name.toUpperCase() === trimmed);
  return byName ? byName.code : null;
}

/** Convierte un código ISO-2 en emoji de bandera (fallback accesible). */
export function countryCodeToEmoji(code: string): string {
  const norm = normalizeCountryCode(code);
  if (!norm) return "🏳️";
  const known = COUNTRY_MAP.get(norm);
  if (known) return known.emoji;
  return String.fromCodePoint(
    0x1f1e6 + norm.charCodeAt(0) - 65,
    0x1f1e6 + norm.charCodeAt(1) - 65,
  );
}

/** Devuelve el objeto de país (nombre y emoji) para cualquier código ISO-2 válido. */
export function getCountryInfo(raw: string | null | undefined): CountryOption | null {
  const norm = normalizeCountryCode(raw);
  if (!norm) return null;
  const known = COUNTRY_MAP.get(norm);
  if (known) return known;
  return {
    code: norm,
    name: norm,
    emoji: countryCodeToEmoji(norm),
  };
}

/** URL de bandera en PNG nítido (funciona en Windows/Linux/macOS/móvil donde el emoji no dibuja bandera). */
export function getFlagImageUrl(code: string, width: 24 | 40 | 48 = 40): string {
  const norm = normalizeCountryCode(code) || DEFAULT_COUNTRY_CODE;
  return `https://flagcdn.com/w${width}/${norm.toLowerCase()}.png`;
}

/** Formatea en español el día exacto en que el jugador se unió a VANTS. */
export function formatJoinDateEs(raw: string | number | Date | null | undefined): string | null {
  if (raw == null || raw === "") return null;
  const d = raw instanceof Date ? raw : new Date(raw);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("es", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}

/** Resuelve el país del jugador: guardado local -> país del perfil/FACEIT -> idioma del navegador -> VE. */
export function resolvePlayerCountry(opts: {
  uid?: string | null;
  apiCountry?: string | null;
  navigatorLocale?: string | null;
}): string {
  if (opts.uid && typeof window !== "undefined") {
    try {
      const saved = normalizeCountryCode(window.localStorage.getItem(STORAGE_COUNTRY_PREFIX + opts.uid));
      if (saved) return saved;
    } catch {
      // ignore storage errors
    }
  }
  const fromApi = normalizeCountryCode(opts.apiCountry);
  if (fromApi) return fromApi;
  const locale =
    opts.navigatorLocale ??
    (typeof navigator !== "undefined" ? navigator.language : null);
  const fromLocale = normalizeCountryCode(locale);
  if (fromLocale && COUNTRY_MAP.has(fromLocale)) return fromLocale;
  return DEFAULT_COUNTRY_CODE;
}

export function savePlayerCountry(uid: string | null | undefined, code: string): string {
  const norm = normalizeCountryCode(code) || DEFAULT_COUNTRY_CODE;
  if (uid && typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_COUNTRY_PREFIX + uid, norm);
    } catch {
      // ignore storage errors
    }
  }
  return norm;
}

/** Resuelve la fecha de ingreso a VANTS: fecha de Firebase/API o primera sesión registrada localmente. */
export function resolvePlayerJoinedAt(opts: {
  uid?: string | null;
  authCreatedAt?: string | null;
  apiJoinedAt?: string | null;
}): string | null {
  for (const candidate of [opts.apiJoinedAt, opts.authCreatedAt]) {
    if (candidate) {
      const parsed = new Date(candidate);
      if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
    }
  }
  if (opts.uid && typeof window !== "undefined") {
    try {
      const key = STORAGE_JOINED_PREFIX + opts.uid;
      const existing = window.localStorage.getItem(key);
      if (existing && !Number.isNaN(new Date(existing).getTime())) return existing;
      const nowIso = new Date().toISOString();
      window.localStorage.setItem(key, nowIso);
      return nowIso;
    } catch {
      // ignore storage errors
    }
  }
  return null;
}

/** Primeros 1000 jugadores registrados en VANTS reciben automáticamente FOUNDER y MEMBER. */
export const FOUNDER_AUTO_LIMIT = 1000;
export const DEFAULT_GRANTED_BADGES = ["FOUNDER", "MEMBER"] as const;
export const MAX_VITRINA_BADGES = 6;
const STORAGE_VITRINA_PREFIX = "vants_badge_vitrina_";

export function normalizeBadgeCode(code: string | null | undefined): string | null {
  if (!code) return null;
  const clean = code.trim().toUpperCase();
  return clean || null;
}

/** Devuelve todas las insignias desbloqueadas del jugador, otorgando automáticamente FOUNDER y MEMBER al registrarse. */
export function getGrantedBadges(opts: {
  apiBadges?: string[] | null;
  fundador?: boolean;
  sello?: string | null;
  registered?: boolean;
}): string[] {
  const set = new Set<string>();
  const add = (c: string | null | undefined) => {
    const n = normalizeBadgeCode(c);
    if (n) set.add(n);
  };
  if (opts.fundador) add("SOCIO");
  add(opts.sello);
  if (opts.registered !== false) {
    for (const b of DEFAULT_GRANTED_BADGES) add(b);
  }
  for (const b of opts.apiBadges || []) add(b);
  return Array.from(set);
}

/** Lee la vitrina guardada localmente (hasta 6 insignias ordenadas; la #1 es la insignia principal del avatar). */
export function getSavedBadgeShowcase(uid: string | null | undefined): string[] {
  if (!uid || typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_VITRINA_PREFIX + uid);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((x) => (typeof x === "string" ? normalizeBadgeCode(x) : null))
      .filter((x): x is string => Boolean(x))
      .slice(0, MAX_VITRINA_BADGES);
  } catch {
    return [];
  }
}

export function saveBadgeShowcase(uid: string | null | undefined, codes: string[]): string[] {
  const unique: string[] = [];
  for (const c of codes) {
    const norm = normalizeBadgeCode(c);
    if (norm && !unique.includes(norm) && unique.length < MAX_VITRINA_BADGES) unique.push(norm);
  }
  if (uid && typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_VITRINA_PREFIX + uid, JSON.stringify(unique));
      window.dispatchEvent(new CustomEvent("vants:vitrina-updated", { detail: { uid, codes: unique } }));
    } catch {
      // ignore storage errors
    }
  }
  return unique;
}

/** Resuelve la insignia de esquina del avatar (elección de vitrina #1, sello activo, fundador, conseguida o FOUNDER automático). */
export function resolveAvatarBadge(opts: {
  preferredBadge?: string | null;
  sello?: string | null;
  fundador?: boolean;
  conseguidas?: string[] | null;
  registered?: boolean;
}): string {
  const preferred = normalizeBadgeCode(opts.preferredBadge);
  if (preferred) return preferred;
  const cleanSello = normalizeBadgeCode(opts.sello);
  if (cleanSello) return cleanSello;
  if (opts.fundador) return "SOCIO";
  const destacada = (opts.conseguidas || []).find((c) => c && c.toUpperCase() !== "MEMBER");
  if (destacada) return destacada.trim().toUpperCase();
  return opts.registered === false ? "MEMBER" : "FOUNDER";
}

export interface SupportTicket {
  id: string;
  categoria: string;
  asunto: string;
  mensaje: string;
  estado: "recibido" | "en_revision";
  creadoEn: string;
}

const STORAGE_SUPPORT_PREFIX = "vants_support_tickets_";

export function getSupportTickets(uid: string | null | undefined): SupportTicket[] {
  if (!uid || typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_SUPPORT_PREFIX + uid);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSupportTickets(uid: string | null | undefined, tickets: SupportTicket[]): void {
  if (!uid || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_SUPPORT_PREFIX + uid, JSON.stringify(tickets.slice(0, 30)));
  } catch {
    // ignore storage errors
  }
}

const STORAGE_AVATAR_PREFIX = "vants_player_avatar_";

/** Comprueba si la foto de la cuenta (Google/Twitch/Discord) se puede sincronizar al perfil público. */
export function isSyncableAccountPhoto(url: string | null | undefined): boolean {
  if (!url) return false;
  return /^https:\/\//i.test(url) && !/cdn\.auth0\.com|gravatar\.com/i.test(url);
}

export function getSavedPlayerAvatar(uid: string | null | undefined): string | null {
  if (!uid || typeof window === "undefined") return null;
  try {
    const val = window.localStorage.getItem(STORAGE_AVATAR_PREFIX + uid);
    return val && val.trim() ? val : null;
  } catch {
    return null;
  }
}

export function savePlayerAvatar(uid: string | null | undefined, avatar: string | null): void {
  if (!uid || typeof window === "undefined") return;
  try {
    if (!avatar) window.localStorage.removeItem(STORAGE_AVATAR_PREFIX + uid);
    else window.localStorage.setItem(STORAGE_AVATAR_PREFIX + uid, avatar);
  } catch {
    // ignore storage errors
  }
}

/** Resuelve el avatar visible en Sala, Ranked y Perfil priorizando la foto real del jugador. */
export function resolveSyncedAvatar(opts: {
  apiAvatar?: string | null;
  isCurrentUser?: boolean;
  savedAvatar?: string | null;
  accountPicture?: string | null;
}): string | null {
  if (opts.isCurrentUser) {
    const syncableAccount = isSyncableAccountPhoto(opts.accountPicture) ? opts.accountPicture! : null;
    return opts.savedAvatar || opts.apiAvatar || syncableAccount || null;
  }
  return opts.apiAvatar || null;
}

export interface SalaAccountItem {
  key: string;
  href: string;
  nick: string;
  avatar: string | null;
  fundador: boolean;
  xp: number;
  nivel: number | null;
  elo: number | null;
  sello?: string | null;
  rol?: string | null;
  pais?: string | null;
  gameSlug?: string | null;
  gameName?: string | null;
}

export interface SalaRawAccount {
  pid: string;
  nick: string;
  avatar: string | null;
  fundador: boolean;
  xp: number;
  nivel: number | null;
  elo: number | null;
  sello?: string | null;
  alias?: string[];
}

export interface SalaRawRosterPlayer {
  slug: string;
  nombre: string;
  rol?: string | null;
  pais?: string | null;
  gameSlug?: string | null;
  gameName?: string | null;
  /** pid de la cuenta registrada cuando el jugador de plantilla está vinculado (roster oficial). */
  pid?: string | null;
}

/** Fusiona cuentas registradas (/int/jugadores), jugador logueado y jugadores de plantillas en una sola lista sin duplicados (por pid de cuenta o, en su defecto, por nombre/alias). */
export function mergeSalaAccounts(opts: {
  accounts: SalaRawAccount[];
  rosterPlayers?: SalaRawRosterPlayer[];
  currentUser?: {
    authenticated: boolean;
    sub?: string | null;
    nick?: string | null;
    savedAvatar?: string | null;
    accountPicture?: string | null;
    preferredBadge?: string | null;
  };
}): SalaAccountItem[] {
  const { accounts, rosterPlayers = [], currentUser } = opts;
  const myNick = (currentUser?.nick || "").trim();
  const myNickLower = myNick.toLowerCase();
  const aliasToIndex = new Map<string, number>();
  const pidToIndex = new Map<string, number>();
  let matchedSelf = false;

  const list: SalaAccountItem[] = accounts.map((c, idx) => {
    const nickLower = c.nick.trim().toLowerCase();
    const aliases = [nickLower, ...(c.alias || []).map((a) => a.trim().toLowerCase())].filter(Boolean);
    const isMe =
      Boolean(currentUser?.authenticated) &&
      Boolean(
        (currentUser?.sub && c.pid === currentUser.sub) ||
          (myNickLower && aliases.includes(myNickLower)),
      );
    if (isMe) matchedSelf = true;
    for (const a of aliases) {
      if (!aliasToIndex.has(a)) aliasToIndex.set(a, idx);
    }
    if (c.pid && !pidToIndex.has(c.pid)) pidToIndex.set(c.pid, idx);
    const badge = resolveAvatarBadge({
      preferredBadge: isMe ? currentUser?.preferredBadge : null,
      sello: c.sello,
      fundador: c.fundador,
      registered: true,
    });
    return {
      key: c.pid,
      href: "/u/" + c.pid,
      nick: c.nick,
      avatar: resolveSyncedAvatar({
        apiAvatar: c.avatar,
        isCurrentUser: isMe,
        savedAvatar: currentUser?.savedAvatar,
        accountPicture: currentUser?.accountPicture,
      }),
      fundador: c.fundador,
      xp: c.xp,
      nivel: c.nivel,
      elo: c.elo,
      sello: badge,
    };
  });

  if (currentUser?.authenticated && myNick && !matchedSelf) {
    const idx = list.length;
    aliasToIndex.set(myNickLower, idx);
    list.push({
      key: "__self__",
      href: "/perfil",
      nick: myNick,
      avatar: resolveSyncedAvatar({
        isCurrentUser: true,
        savedAvatar: currentUser.savedAvatar,
        accountPicture: currentUser.accountPicture,
      }),
      fundador: false,
      xp: 0,
      nivel: null,
      elo: null,
      sello: resolveAvatarBadge({
        preferredBadge: currentUser.preferredBadge,
        registered: true,
      }),
    });
  }

  for (const p of rosterPlayers) {
    const nombre = p.nombre.trim();
    if (!nombre) continue;
    const keyLower = nombre.toLowerCase();
    // Prioridad: pid de cuenta registrada (roster oficial vinculado) → aunque el nombre de
    // plantilla difiera del nick (p. ej. plantilla "FEISS" vs cuenta "FE1SS").
    const idxPorPid = p.pid ? pidToIndex.get(p.pid) : undefined;
    const existingIdx = idxPorPid !== undefined ? idxPorPid : aliasToIndex.get(keyLower);
    if (existingIdx !== undefined) {
      const existing = list[existingIdx];
      if (!existing.rol && p.rol) existing.rol = p.rol;
      if (!existing.pais && p.pais) existing.pais = p.pais;
      if (!existing.gameSlug && p.gameSlug) existing.gameSlug = p.gameSlug;
      if (!existing.gameName && p.gameName) existing.gameName = p.gameName;
      continue;
    }
    const isMe = Boolean(currentUser?.authenticated && myNickLower && keyLower === myNickLower);
    aliasToIndex.set(keyLower, list.length);
    list.push({
      key: "roster-" + p.slug,
      href: "/jugadores/" + p.slug,
      nick: nombre,
      avatar: resolveSyncedAvatar({
        apiAvatar: null,
        isCurrentUser: isMe,
        savedAvatar: currentUser?.savedAvatar,
        accountPicture: currentUser?.accountPicture,
      }),
      fundador: false,
      xp: 0,
      nivel: null,
      elo: null,
      sello: resolveAvatarBadge({
        preferredBadge: isMe ? currentUser?.preferredBadge : null,
        registered: true,
      }),
      rol: p.rol || null,
      pais: p.pais || null,
      gameSlug: p.gameSlug || null,
      gameName: p.gameName || null,
    });
  }

  return list;
}

const SOCIAL_PLATFORMS = new Set(["twitch", "kick", "youtube", "x", "tiktok", "instagram"]);

function normalizePlatformKey(raw: string): string {
  const k = raw.trim().toLowerCase();
  return k === "twitter" ? "x" : k;
}

/**
 * Separa cuentas de juego vinculadas (Discord, Steam, FACEIT, Riot, Epic)
 * de redes sociales/directo (Twitch, Kick, YouTube, X, TikTok, Instagram)
 * deduplicando cada plataforma para que ninguna red salga dos veces en /u/:pid.
 */
export function splitProfileAccountsAndSocials(
  cuentas: readonly { plataforma: string; handle: string; id?: string | null; url?: string | null }[] | null | undefined,
  redes: Record<string, string> | null | undefined,
): {
  cuentasJuego: { plataforma: string; handle: string; id?: string | null; url?: string | null }[];
  redesSociales: { plataforma: string; valor: string }[];
} {
  const cuentasJuego: { plataforma: string; handle: string; id?: string | null; url?: string | null }[] = [];
  const seenCuentas = new Set<string>();
  const redesSociales: { plataforma: string; valor: string }[] = [];
  const seenRedes = new Set<string>();

  for (const [rawKey, rawVal] of Object.entries(redes || {})) {
    const plataforma = normalizePlatformKey(rawKey);
    const valor = String(rawVal || "").trim();
    if (!plataforma || !valor || seenRedes.has(plataforma)) continue;
    seenRedes.add(plataforma);
    redesSociales.push({ plataforma, valor });
  }

  for (const c of cuentas || []) {
    const plataforma = normalizePlatformKey(c.plataforma || "");
    const handle = String(c.handle || "").trim();
    if (!plataforma) continue;
    if (SOCIAL_PLATFORMS.has(plataforma)) {
      if (!handle || seenRedes.has(plataforma)) continue;
      seenRedes.add(plataforma);
      redesSociales.push({ plataforma, valor: handle });
      continue;
    }
    if (seenCuentas.has(plataforma)) continue;
    seenCuentas.add(plataforma);
    cuentasJuego.push({ plataforma, handle, id: c.id ?? null, url: c.url ?? null });
  }

  return { cuentasJuego, redesSociales };
}