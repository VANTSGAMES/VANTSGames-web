/* Tipos del puente de escritorio: en la web no existe el puente, solo se conservan las firmas. */
type NubeEntrada = unknown; type NubeEvento = unknown; type VozEstado = unknown; type VozEvento = unknown;

export const VANTS_SITE_ORIGIN = "https://vants.cc";
export const VANTS_INT_ORIGIN = "https://vants.cc/int";

export interface TorneoDesktopItem {
  slug: string;
  nombre: string;
  estado: "upcoming" | "ongoing" | "finished" | string;
  region?: string | null;
  formato?: string | null;
  inicia_at?: string | null;
  max_equipos?: number | null;
  inscritos?: number | null;
  is_demo?: boolean;
  game?: { slug: string; nombre?: string } | null;
  prize?: { value?: number | null; currency?: string | null; label?: string | null } | null;
}

export interface LfgDesktopItem {
  id: number;
  authorNick: string;
  type: "lft" | "lfg" | "scrim" | string;
  gameSlug: string;
  title: string;
  teamName: string | null;
  roleNeeded: string;
  rankLevel: string;
  schedule: string;
  region: string;
  slotsOpen: number;
  contact: string;
  notes: string | null;
  expiresAt: string;
  applicationsCount: number;
}

export interface DirectoItem {
  plataforma: "twitch" | "kick" | string;
  canal: string;
  nombre: string;
  en_vivo: boolean;
  titulo: string | null;
  juego: string | null;
  espectadores: number | null;
  miniatura: string | null;
  url: string;
  desde: string | null;
}

export interface JugadorItem {
  pid: string;
  nick: string;
  avatar: string | null;
  fundador: boolean;
  xp: number;
  sello: string | null;
  nivel: number | null;
  elo: number | null;
}

export interface EquipoFaceitItem {
  id: string;
  nombre: string;
  tag: string | null;
  avatar: string | null;
  url: string;
  jugadores?: Array<{ id: string; nickname: string; nivel: number | null; elo: number | null }>;
}

export interface ClipComunidadItem {
  id: string;
  plataforma: string;
  url: string;
  titulo: string;
  juego: string;
  miniatura: string | null;
  autor: string | null;
  creado: string | null;
}

export interface LocalClipItem {
  name: string;
  game: string;
  path: string;
  sizeMb: number;
  mtimeMs: number;
  origen?: "clipper" | string;
}

export interface ShieldReport {
  status: "clean" | "flagged";
  code: string;
  checkedAt: string;
  appVersion: string;
  packaged: boolean;
  platform: string;
  processCount: number;
  activeAntiCheats: Array<{ id: string; name: string }>;
  antiCheats?: Array<{ id: string; name: string; juegos: string[]; estado: "activo" | "instalado" | "no_instalado" | "desconocido"; servicios: Record<string, string>; proceso: boolean }>;
  flaggedTools: Array<{ label: string; process: string }>;
}

export interface VantsDesktopBridge {
  platform: string;
  minimize: () => Promise<{ ok: boolean }>;
  toggleMaximize: () => Promise<{ maximized: boolean }>;
  close: () => Promise<{ ok: boolean }>;
  isMaximized: () => Promise<{ maximized: boolean }>;
  onWindowState?: (listener: (state: { maximized: boolean }) => void) => () => void;
  launchGame: (gameId: string) => Promise<{ ok: boolean; error?: string }>;
  openExternal: (url: string) => Promise<{ ok: boolean; error?: string }>;
  openInAppModal?: (url: string) => Promise<{ ok: boolean; error?: string }>;
  authOAuth?: (proveedor: string) => Promise<{ ok: boolean; session?: AuthSession; error?: string }>;
  riotConectar?: (url: string) => Promise<{ ok: boolean; riot?: string | null; error?: string }>;
  authHelloEstado?: () => Promise<{ disponible: boolean; motivo: string; activo: boolean }>;
  authHelloActivar?: () => Promise<{ ok: boolean; error?: string }>;
  authHelloEntrar?: () => Promise<{ ok: boolean; session?: AuthSession; error?: string }>;
  authHelloQuitar?: () => Promise<{ ok: boolean }>;
  authRecordar?: (rt: string) => Promise<{ ok: boolean }>;
  authSalir?: () => Promise<{ ok: boolean }>;
  verDirecto?: (plataforma: string, canal: string, nombre?: string) => Promise<{ ok: boolean; error?: string }>;
  scanCortexClips: () => Promise<{ folders: string[]; clips: LocalClipItem[] }>;
  clipThumb?: (filePath: string) => Promise<{ ok: boolean; dataUrl?: string }>;
  openClipFile: (filePath: string) => Promise<{ ok: boolean; error?: string }>;
  revealClipFolder: (filePath: string) => Promise<{ ok: boolean; error?: string }>;
  runShieldCheck: () => Promise<ShieldReport>;
  /** Solo durante el check-in de un torneo: sin torneoId el proceso principal responde error "sin_torneo". */
  startShieldHeartbeat?: (payload: { accessToken: string; torneoId: string; nick?: string }) => Promise<{ ok: boolean; intervalMs?: number; error?: string }>;
  stopShieldHeartbeat?: () => Promise<{ ok: boolean }>;
  onShieldHeartbeat?: (listener: (state: { ok: boolean; ac?: { badge?: string; vanguard_on?: boolean; faceit_ac_on?: boolean }; updatedAt?: string; error?: string; shieldReport?: ShieldReport }) => void) => () => void;
  /** `store: true` en el build de Microsoft Store (AppX/MSIX): se actualiza desde la Store. */
  getAppVersion: () => Promise<{ version: string; packaged: boolean; store?: boolean }>;
  checkForUpdates: () => Promise<{ supported: boolean; store?: boolean; currentVersion?: string; latestVersion?: string | null; error?: string }>;
  installUpdate: () => Promise<{ ok: boolean }>;
  launcherState?: (cambios?: { minimizeToTray?: boolean; startWithWindows?: boolean }) => Promise<{
    schemaVersion: number;
    currentVersion: string | null;
    lastKnownGoodVersion: string | null;
    lastSuccessfulLaunchAt: number | null;
    launches: number;
    minimizeToTray: boolean;
    startWithWindows: boolean;
    protocolRegistered: boolean;
    appId: string;
  }>;
  quitApp?: () => Promise<{ ok: boolean }>;
  onDeepLink?: (listener: (action: { kind: string; tab?: string; gameId?: string; plataforma?: string; canal?: string; orden?: string }) => void) => () => void;
  /** Último estado del actualizador (para no perder una descarga ya terminada). */
  getUpdateStatus?: () => Promise<{ state: string; version?: string; percent?: number } | null>;
  onUpdateStatus?: (listener: (payload: { state: string; version?: string; percent?: number; message?: string }) => void) => () => void;
  // Voz «saca clip» y VANTS Clipper Cloud (clips.vants.cc)
  vozEstado?: () => Promise<VozEstado>;
  onVozEstado?: (listener: (e: VozEstado) => void) => () => void;
  onVozEvento?: (listener: (e: VozEvento) => void) => () => void;
  nubeSesion?: (token: string | null) => Promise<{ ok: boolean; conectado: boolean }>;
  nubeSubir?: (o: { ruta: string; titulo?: string; youtube?: boolean; privacidad?: "public" | "unlisted" | "private"; publico?: boolean }) => Promise<{ ok: boolean; id?: string; video?: string; youtube?: string | null; error?: string }>;
  nubeRegistro?: () => Promise<Record<string, NubeEntrada>>;
  onNubeEvento?: (listener: (e: NubeEvento) => void) => () => void;
}

declare global {
  interface Window {
    vantsDesktop?: VantsDesktopBridge;
  }
}

export function getDesktopBridge(): VantsDesktopBridge | null {
  return typeof window !== "undefined" && window.vantsDesktop ? window.vantsDesktop : null;
}

export function openUrl(url: string): void {
  const bridge = getDesktopBridge();
  if (bridge && bridge.openExternal) {
    void bridge.openExternal(url);
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

export function openInApp(url: string): void {
  const bridge = getDesktopBridge();
  if (bridge && bridge.openInAppModal) {
    void bridge.openInAppModal(url);
    return;
  }
  window.location.href = url;
}

function readCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem("vants_app_cache_" + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data: T };
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, data: T): void {
  try {
    localStorage.setItem("vants_app_cache_" + key, JSON.stringify({ at: Date.now(), data }));
  } catch {
    // ignorar cuota llena
  }
}

async function fetchJsonCached<T>(cacheKey: string, path: string, fallback: T): Promise<{ data: T; fromCache: boolean }> {
  try {
    const res = await fetch(VANTS_INT_ORIGIN + path, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) throw new Error("http_" + res.status);
    const data = (await res.json()) as T;
    writeCache(cacheKey, data);
    return { data, fromCache: false };
  } catch {
    const cached = readCache<T>(cacheKey);
    return { data: cached ?? fallback, fromCache: true };
  }
}

export async function fetchDirectos(): Promise<{ directos: DirectoItem[]; offline: boolean }> {
  const { data, fromCache } = await fetchJsonCached<{ ok?: boolean; directos?: DirectoItem[] }>(
    "directos",
    "/directos",
    { directos: [] },
  );
  return { directos: Array.isArray(data.directos) ? data.directos : [], offline: fromCache };
}

export async function fetchJugadores(): Promise<{ jugadores: JugadorItem[]; offline: boolean }> {
  const { data, fromCache } = await fetchJsonCached<{ ok?: boolean; jugadores?: JugadorItem[] }>(
    "jugadores",
    "/jugadores",
    { jugadores: [] },
  );
  return { jugadores: Array.isArray(data.jugadores) ? data.jugadores : [], offline: fromCache };
}

export async function fetchEquiposFaceit(): Promise<{ equipos: EquipoFaceitItem[]; offline: boolean }> {
  const { data, fromCache } = await fetchJsonCached<{ ok?: boolean; equipos?: EquipoFaceitItem[] }>(
    "equipos",
    "/equipos-faceit",
    { equipos: [] },
  );
  return { equipos: Array.isArray(data.equipos) ? data.equipos : [], offline: fromCache };
}

export async function fetchClipsComunidad(): Promise<{ clips: ClipComunidadItem[]; offline: boolean }> {
  const { data, fromCache } = await fetchJsonCached<{ ok?: boolean; clips?: ClipComunidadItem[] }>(
    "clips",
    "/clips/comunidad",
    { clips: [] },
  );
  return { clips: Array.isArray(data.clips) ? data.clips : [], offline: fromCache };
}

export async function fetchTorneos(): Promise<{ torneos: TorneoDesktopItem[]; offline: boolean }> {
  try {
    const res = await fetch(VANTS_SITE_ORIGIN + "/api/tournaments?pag=1&porPagina=30", {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) throw new Error("http_" + res.status);
    const j = (await res.json()) as { data?: { items?: TorneoDesktopItem[] }; items?: TorneoDesktopItem[] };
    const items = (j.data?.items || j.items || []).filter((t) => !t.is_demo);
    writeCache("torneos", items);
    return { torneos: items, offline: false };
  } catch {
    const cached = readCache<TorneoDesktopItem[]>("torneos");
    return { torneos: cached || [], offline: true };
  }
}

export async function fetchLfgListings(): Promise<{ listings: LfgDesktopItem[]; offline: boolean }> {
  const { data, fromCache } = await fetchJsonCached<{ ok?: boolean; listings?: LfgDesktopItem[] }>(
    "lfg",
    "/community/lfg",
    { listings: [] },
  );
  return { listings: Array.isArray(data.listings) ? data.listings : [], offline: fromCache };
}

export interface InsigniaCatalogItem {
  code: string;
  nombre: string;
  categoria: string;
  rareza: "common" | "rare" | "epic" | "legendary" | "mythic" | string;
  color: string;
  forma: string;
  icono: string;
  descripcion: string;
  requisito: string;
  titulares?: number;
}

export interface PerfilPublicoData {
  pid: string;
  nick: string;
  avatar: string | null;
  fundador: boolean;
  xp: number;
  desde: string | null;
  banner: string | null;
  sello: string | null;
  insignias: string[];
  faceit: {
    nick: string;
    nivel: number | null;
    elo: number | null;
    partidas: number | null;
    winrate: number | null;
    kd: number | null;
    url: string;
  } | null;
  valorant: {
    riot: string | null;
    tier: string | null;
    rr: number | null;
    icono: string | null;
    pico: string | null;
  } | null;
  fortnite: {
    nombre: string | null;
    stats?: { victorias: number | null; kd: number | null; partidas: number | null } | null;
  } | null;
  logros: { faceit: number; valorant: number; total: number };
}

export interface AuthSession {
  token: string;
  user: {
    sub: string;
    email: string | null;
    name: string;
    picture: string | null;
  };
}

const SESSION_KEY = "vants_app_session_v1";

export function getSavedSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(sess: AuthSession | null): void {
  try {
    if (!sess) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
  } catch {
    // ignorar
  }
}

function puenteAuth() {
  return typeof window !== "undefined" ? (window as unknown as { banterDesktop?: VantsDesktopBridge }).banterDesktop : undefined;
}

/** Google o Discord dentro del launcher (ventana propia, sin abrir el navegador). */
export async function entrarConProveedor(proveedor: "google" | "discord"): Promise<{ ok: boolean; session?: AuthSession; error?: string }> {
  const b = puenteAuth();
  if (!b?.authOAuth) return { ok: false, error: "solo_launcher" };
  const r = await b.authOAuth(proveedor);
  if (r.ok && r.session) saveSession(r.session);
  return r;
}

export async function estadoWindowsHello(): Promise<{ disponible: boolean; activo: boolean }> {
  const b = puenteAuth();
  if (!b?.authHelloEstado) return { disponible: false, activo: false };
  try {
    const r = await b.authHelloEstado();
    return { disponible: r.disponible, activo: r.activo };
  } catch {
    return { disponible: false, activo: false };
  }
}

export async function entrarConWindowsHello(): Promise<{ ok: boolean; session?: AuthSession; error?: string }> {
  const b = puenteAuth();
  if (!b?.authHelloEntrar) return { ok: false, error: "solo_launcher" };
  const r = await b.authHelloEntrar();
  if (r.ok && r.session) saveSession(r.session);
  return r;
}

export async function activarWindowsHello(): Promise<{ ok: boolean; error?: string }> {
  const b = puenteAuth();
  if (!b?.authHelloActivar) return { ok: false, error: "solo_launcher" };
  return b.authHelloActivar();
}

export function salirDelLauncher(): void {
  void puenteAuth()?.authSalir?.();
}

export interface CanjeCodigo { codigo: string; recompensa: string; creado: string }

/** Canjea un código de VANTS (créditos o insignia) en la cuenta de la sesión. */
export async function canjearCodigo(token: string, codigo: string): Promise<{ ok: boolean; recompensa?: string; error?: string }> {
  try {
    const res = await fetch(VANTS_INT_ORIGIN + "/codigos/canjear", {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ codigo }),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; recompensa?: string; error?: string };
    if (res.status === 401) return { ok: false, error: "sin_sesion" };
    return j.ok ? { ok: true, recompensa: j.recompensa } : { ok: false, error: j.error || "http_" + res.status };
  } catch {
    return { ok: false, error: "red_no_disponible" };
  }
}

export async function misCanjes(token: string): Promise<CanjeCodigo[]> {
  try {
    const res = await fetch(VANTS_INT_ORIGIN + "/codigos/mios", { headers: { Authorization: "Bearer " + token, Accept: "application/json" } });
    const j = (await res.json().catch(() => ({}))) as { canjes?: CanjeCodigo[] };
    return Array.isArray(j.canjes) ? j.canjes : [];
  } catch {
    return [];
  }
}

export interface PagoVants { referencia: string; concepto: string; plan: string | null; periodo: string | null; importe_cents: number; moneda: string; metodo: string | null; estado: string | null; fecha: string }
export interface MovCreditos { delta: number; motivo: string; ref: string | null; creado: string }

export async function misPagos(token: string): Promise<PagoVants[] | null> {
  try {
    const res = await fetch(VANTS_INT_ORIGIN + "/pagos/mios", { headers: { Authorization: "Bearer " + token, Accept: "application/json" } });
    if (!res.ok) return null;
    const j = (await res.json().catch(() => ({}))) as { pagos?: PagoVants[] };
    return Array.isArray(j.pagos) ? j.pagos : [];
  } catch {
    return null;
  }
}

export async function misCreditos(token: string): Promise<{ saldo: number; tope: number; movimientos: MovCreditos[] } | null> {
  try {
    const res = await fetch(VANTS_INT_ORIGIN + "/creditos", { headers: { Authorization: "Bearer " + token, Accept: "application/json" } });
    if (!res.ok) return null;
    const j = (await res.json().catch(() => ({}))) as { saldo?: number; tope?: number; movimientos?: MovCreditos[] };
    return { saldo: Number(j.saldo) || 0, tope: Number(j.tope) || 0, movimientos: Array.isArray(j.movimientos) ? j.movimientos : [] };
  } catch {
    return null;
  }
}

export interface NotificacionVants { id: number; tipo: string; titulo: string; cuerpo: string | null; url: string | null; creada: string; leida: boolean }

export async function leerNotificaciones(token: string): Promise<{ sin_leer: number; notificaciones: NotificacionVants[] } | null> {
  try {
    const res = await fetch(VANTS_INT_ORIGIN + "/notificaciones", { headers: { Authorization: "Bearer " + token, Accept: "application/json" } });
    if (!res.ok) return null;
    const j = (await res.json().catch(() => ({}))) as { sin_leer?: number; notificaciones?: NotificacionVants[] };
    return { sin_leer: Number(j.sin_leer) || 0, notificaciones: Array.isArray(j.notificaciones) ? j.notificaciones : [] };
  } catch {
    return null;
  }
}

export async function marcarNotificacionesLeidas(token: string): Promise<void> {
  await fetch(VANTS_INT_ORIGIN + "/notificaciones/leer", { method: "POST", headers: { Authorization: "Bearer " + token } }).catch(() => null);
}

export interface RecompensasVants {
  premios: { motivo: string; texto: string; creditos: number }[];
  clips_dia: number;
  pase: { coste: number; dias: number };
  ganadas: { motivo: string; texto: string; creditos: number; creado: string }[];
}

export async function leerRecompensas(token: string): Promise<RecompensasVants | null> {
  try {
    const res = await fetch(VANTS_INT_ORIGIN + "/recompensas", { headers: { Authorization: "Bearer " + token, Accept: "application/json" } });
    if (!res.ok) return null;
    return (await res.json()) as RecompensasVants;
  } catch {
    return null;
  }
}

export async function cambiarCreditosPorPase(token: string): Promise<{ ok: boolean; dias?: number; hasta?: string; saldo?: number; error?: string }> {
  try {
    const res = await fetch(VANTS_INT_ORIGIN + "/recompensas/pase", { method: "POST", headers: { Authorization: "Bearer " + token, Accept: "application/json" } });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; dias?: number; hasta?: string; saldo?: number; error?: string };
    return j.ok ? { ok: true, dias: j.dias, hasta: j.hasta, saldo: j.saldo } : { ok: false, error: j.error || "http_" + res.status };
  } catch {
    return { ok: false, error: "red_no_disponible" };
  }
}

export interface EstadoRiot { disponible: boolean; conectado: boolean; riot: string | null; sincronizado: string | null; partidas: number; pendientes: number | null }

export async function estadoRiot(token: string): Promise<EstadoRiot | null> {
  return getIntAuth<EstadoRiot>("/riot/estado", token);
}

/** «Conectar con Riot»: en el launcher abre el inicio de sesión de Riot en una ventana propia. */
export async function conectarRiot(token: string): Promise<{ ok: boolean; riot?: string | null; error?: string }> {
  try {
    const res = await fetch(VANTS_INT_ORIGIN + "/riot/conectar", { method: "POST", headers: { Authorization: "Bearer " + token, Accept: "application/json" } });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: string };
    if (!j.ok || !j.url) return { ok: false, error: j.error || "http_" + res.status };
    const b = puenteAuth();
    if (b?.riotConectar) return b.riotConectar(j.url);
    window.open(j.url, "_blank", "noopener");
    return { ok: true, riot: null };
  } catch {
    return { ok: false, error: "red_no_disponible" };
  }
}

export async function sincronizarRiot(token: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(VANTS_INT_ORIGIN + "/riot/sincronizar", { method: "POST", headers: { Authorization: "Bearer " + token, Accept: "application/json" } });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    return j.ok ? { ok: true } : { ok: false, error: j.error || "http_" + res.status };
  } catch {
    return { ok: false, error: "red_no_disponible" };
  }
}

export async function startEmailOtp(email: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(VANTS_INT_ORIGIN + "/auth/email/start", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email: email.trim().toLowerCase() }),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    return { ok: Boolean(res.ok && j.ok), error: j.error };
  } catch {
    return { ok: false, error: "red_no_disponible" };
  }
}

export async function verifyEmailOtp(email: string, code: string): Promise<{ ok: boolean; session?: AuthSession; error?: string }> {
  try {
    const res = await fetch(VANTS_INT_ORIGIN + "/auth/email/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email: email.trim().toLowerCase(), code: code.trim() }),
    });
    const j = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      access_token?: string;
      refresh_token?: string;
      user?: { sub: string; email: string | null; name: string; picture: string | null };
      error?: string;
    };
    if (!res.ok || !j.ok || !j.access_token || !j.user) {
      return { ok: false, error: j.error || "codigo_incorrecto" };
    }
    const session: AuthSession = { token: j.access_token, user: j.user };
    saveSession(session);
    // El launcher lo guarda solo en memoria, para poder activar Windows Hello.
    if (j.refresh_token) void puenteAuth()?.authRecordar?.(j.refresh_token);
    return { ok: true, session };
  } catch {
    return { ok: false, error: "red_no_disponible" };
  }
}

export async function fetchInsignias(): Promise<{ catalogo: InsigniaCatalogItem[]; offline: boolean }> {
  const { data, fromCache } = await fetchJsonCached<{ ok?: boolean; catalogo?: InsigniaCatalogItem[] }>(
    "insignias",
    "/insignias",
    { catalogo: [] },
  );
  return { catalogo: Array.isArray(data.catalogo) ? data.catalogo : [], offline: fromCache };
}

export async function fetchPerfilPublico(pid: string): Promise<PerfilPublicoData | null> {
  if (!pid) return null;
  const { data } = await fetchJsonCached<{ ok?: boolean; perfil?: PerfilPublicoData }>(
    "perfil_" + pid,
    "/u/" + encodeURIComponent(pid),
    {},
  );
  return data.perfil || null;
}

export async function fetchMisInsignias(token: string): Promise<{ pid: string | null; sello: string | null; conseguidas: string[] } | null> {
  try {
    const res = await fetch(VANTS_INT_ORIGIN + "/insignias/mias", {
      headers: { Authorization: "Bearer " + token, Accept: "application/json" },
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { ok?: boolean; pid?: string; sello?: string | null; conseguidas?: string[] };
    return j && j.ok ? { pid: j.pid || null, sello: j.sello || null, conseguidas: j.conseguidas || ["MEMBER"] } : null;
  } catch {
    return null;
  }
}

export const VANTS_FN_ORIGIN = "https://fn.vants.cc";

/** Sesión de pago de Stripe para un plan (misma función que usa vants.cc/membresias). */
export async function iniciarCheckout(
  token: string,
  plan: string,
  period?: "mo" | "yr",
  currency: "usd" | "eur" = "usd",
): Promise<{ ok: boolean; url?: string; error?: string }> {
  try {
    const res = await fetch(VANTS_FN_ORIGIN + "/fn/stripe-checkout/api/checkout/start", {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ plan, period, currency, return_to: "https://vants.cc/membresias" }),
    });
    const j = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (res.ok && j.url && /^https:\/\/checkout\.stripe\.com\//.test(j.url)) return { ok: true, url: j.url };
    return { ok: false, error: j.error || "http_" + res.status };
  } catch {
    return { ok: false, error: "red_no_disponible" };
  }
}

// ── VANTS IA en el launcher ──────────────────────────────────────────────────
export interface MensajeIA { rol: "user" | "model"; texto: string }

/** Asistente IA de VANTS (int.vants.cc/ai/asistente): mismo cerebro que vants.cc, con el contexto del launcher. */
export async function preguntarIA(token: string | null, mensaje: string, historial: MensajeIA[], ruta: string): Promise<{ ok: boolean; respuesta?: string; error?: string }> {
  try {
    const res = await fetch(VANTS_INT_ORIGIN + "/ai/asistente", {
      method: "POST",
      headers: { ...(token ? { Authorization: "Bearer " + token } : {}), "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        message: mensaje.slice(0, 1200),
        currentPath: ruta.slice(0, 120),
        history: historial.slice(-8).map((m) => ({ role: m.rol, text: m.texto.slice(0, 1500) })),
      }),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; reply?: string; error?: string };
    if (res.ok && j.ok && j.reply) return { ok: true, respuesta: j.reply };
    return { ok: false, error: j.error || "http_" + res.status };
  } catch {
    return { ok: false, error: "red_no_disponible" };
  }
}

/** Estado de la conexión con YouTube (canal, subidas de hoy y límite). */
export async function estadoYoutube(token: string): Promise<{ conectado: boolean; canal: string | null; subidasHoy: number; limite: number } | null> {
  try {
    const res = await fetch(VANTS_INT_ORIGIN + "/youtube/estado", { headers: { Authorization: "Bearer " + token, Accept: "application/json" } });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; conectado?: boolean; canal?: { titulo?: string } | null; subidas_hoy?: number; limite_dia?: number };
    if (!res.ok || !j.ok) return null;
    return { conectado: !!j.conectado, canal: j.canal?.titulo || null, subidasHoy: j.subidas_hoy || 0, limite: j.limite_dia || 0 };
  } catch {
    return null;
  }
}

/** URL de consentimiento de Google para conectar el canal de YouTube. */
export async function urlConectarYoutube(token: string): Promise<string | null> {
  try {
    const res = await fetch(VANTS_INT_ORIGIN + "/youtube/conectar", { method: "POST", headers: { Authorization: "Bearer " + token, Accept: "application/json" } });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string };
    return res.ok && j.ok && j.url && /^https:\/\/accounts\.google\.com\//.test(j.url) ? j.url : null;
  } catch {
    return null;
  }
}

/* ── Estadísticas reales del jugador (las mismas APIs que VANTS Track en vants.cc) ── */

export interface PartidaCs2 { victoria: boolean; mapa: string | null; marcador: string | null; kills: number | null; kd: number | null; adr: number | null; hs: number | null; url: string | null }
export interface EstadCs2 { partidas: number | null; winrate: number | null; kd: number | null; hs: number | null; adr: number | null; racha: number | null; recientes: boolean[] }
/** /int/yo: FACEIT (CS2) del jugador con sesión. */
export interface YoFaceit {
  faceit_vinculado: boolean;
  faceit: {
    jugador: { nickname: string; avatar: string | null; nivel: number | null; elo: number | null; region: string | null; url: string };
    estadisticas: EstadCs2 | null;
    partidas: PartidaCs2[];
  } | null;
}
export interface PartidaValo { victoria: boolean; mapa: string | null; marcador: string | null; agente: string | null; kills: number; muertes: number; asistencias: number; acs: number | null }
/** /int/progreso: VALORANT sincronizado por VantsTracker. */
export interface ProgresoValorant {
  activo: boolean; riot: string | null; fuente: string | null; tier: string | null; icono: string | null; rr: number | null; pico: string | null;
  region: string | null; competitivas: number | null; victorias: number | null;
  stats: Record<string, number | null> | null; partidas: PartidaValo[]; logros: { conseguidos: number; total: number };
}

async function getIntAuth<T>(ruta: string, token: string): Promise<T | null> {
  try {
    const res = await fetch(VANTS_INT_ORIGIN + ruta, { headers: { Authorization: "Bearer " + token, Accept: "application/json" } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export const fetchYoFaceit = (token: string) => getIntAuth<YoFaceit>("/yo", token);
export async function fetchProgresoValorant(token: string): Promise<ProgresoValorant | null> {
  const p = await getIntAuth<{ valorant?: ProgresoValorant }>("/progreso", token);
  return p?.valorant ?? null;
}
