import type { Stream } from "./api";

export type StreamPlatform = "twitch" | "kick";

export interface DirectoInt {
  plataforma: StreamPlatform;
  canal: string;
  nombre: string;
  en_vivo: boolean;
  titulo: string | null;
  juego: string | null;
  espectadores: number | null;
  miniatura: string | null;
  url: string;
  avatar?: string | null;
}

export interface LiveChannelItem {
  key: string;
  plataforma: StreamPlatform;
  canal: string;
  nombre: string;
  enVivo: boolean;
  titulo: string | null;
  juego: string | null;
  espectadores: number | null;
  miniatura: string | null;
  avatar: string | null;
  url: string;
}

export interface ProfileStreamSource {
  nick?: string | null;
  cuentas?: { plataforma: string; handle: string }[] | null;
  redes?: Record<string, string> | null;
}

/**
 * Extrae el slug limpio del canal a partir de un usuario, @usuario o URL de Twitch/Kick.
 */
export function normalizeChannelHandle(value: string | null | undefined): string {
  if (!value) return "";
  let s = value.trim();
  if (!s) return "";
  try {
    if (/^https?:\/\//i.test(s)) {
      const parsed = new URL(s);
      const seg = parsed.pathname.split("/").filter(Boolean)[0] || "";
      s = seg;
    }
  } catch {
    // Fallback al parseo manual
  }
  s = s.replace(/^@+/, "").split(/[?#]/)[0].replace(/\/+$/, "").trim().toLowerCase();
  return s;
}

export function buildChannelUrl(plataforma: StreamPlatform, canal: string): string {
  const clean = normalizeChannelHandle(canal) || canal.trim();
  return plataforma === "kick"
    ? `https://kick.com/${encodeURIComponent(clean)}`
    : `https://www.twitch.tv/${encodeURIComponent(clean)}`;
}

/**
 * Construye la URL de embed oficial para ver el directo dentro de VANTS sin salir de la web.
 */
export function buildEmbedUrl(
  plataforma: StreamPlatform,
  canal: string,
  hostname?: string | null,
): string {
  const clean = normalizeChannelHandle(canal) || canal.trim();
  if (plataforma === "kick") {
    return `https://player.kick.com/${encodeURIComponent(clean)}?autoplay=true`;
  }
  const host = (hostname || (typeof window !== "undefined" ? window.location.hostname : "") || "localhost").trim();
  const parents = Array.from(new Set([host, "vants.cc", "www.vants.cc"].filter(Boolean)));
  const parentParams = parents.map((p) => `parent=${encodeURIComponent(p)}`).join("&");
  return `https://player.twitch.tv/?channel=${encodeURIComponent(clean)}&${parentParams}&autoplay=true`;
}

/**
 * Combina y deduplica canales en vivo/registrados de Twitch y Kick desde `/int/directos` y `/api/twitch/directos`.
 * Ordena primero los que están en vivo, luego por espectadores descendentes y por nombre.
 */
export function mergeLiveChannels(
  intDirectos?: readonly DirectoInt[] | null,
  twitchStreams?: readonly Stream[] | null,
): LiveChannelItem[] {
  const byKey = new Map<string, LiveChannelItem>();

  for (const d of intDirectos || []) {
    const plataforma: StreamPlatform = d.plataforma === "kick" ? "kick" : "twitch";
    const canal = normalizeChannelHandle(d.canal || d.url);
    if (!canal) continue;
    const key = `${plataforma}:${canal}`;
    byKey.set(key, {
      key,
      plataforma,
      canal,
      nombre: (d.nombre || d.canal || canal).trim(),
      enVivo: Boolean(d.en_vivo),
      titulo: d.titulo || null,
      juego: d.juego || null,
      espectadores: typeof d.espectadores === "number" ? d.espectadores : null,
      miniatura: d.miniatura || null,
      avatar: d.avatar || null,
      url: d.url && /^https?:\/\//i.test(d.url) ? d.url : buildChannelUrl(plataforma, canal),
    });
  }

  for (const s of twitchStreams || []) {
    const canal = normalizeChannelHandle(s.canal);
    if (!canal) continue;
    const key = `twitch:${canal}`;
    const existing = byKey.get(key);
    byKey.set(key, {
      key,
      plataforma: "twitch",
      canal,
      nombre: (s.canalNombre || existing?.nombre || s.canal).trim(),
      enVivo: true,
      titulo: s.titulo || existing?.titulo || null,
      juego: s.juego || existing?.juego || null,
      espectadores: typeof s.vistas === "number" ? s.vistas : existing?.espectadores ?? null,
      miniatura: s.mini || existing?.miniatura || null,
      avatar: s.perfil || existing?.avatar || null,
      url: existing?.url || buildChannelUrl("twitch", canal),
    });
  }

  return Array.from(byKey.values()).sort((a, b) => {
    if (a.enVivo !== b.enVivo) return a.enVivo ? -1 : 1;
    const va = a.espectadores ?? -1;
    const vb = b.espectadores ?? -1;
    if (va !== vb) return vb - va;
    return a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" });
  });
}

export function filterChannelsByPlatform(
  channels: readonly LiveChannelItem[],
  platform: "todos" | StreamPlatform,
): LiveChannelItem[] {
  if (platform === "todos") return [...channels];
  return channels.filter((c) => c.plataforma === platform);
}

/**
 * Extrae los handles de Twitch y Kick declarados en un perfil público (cuentas vinculadas y redes).
 */
export function extractProfileStreamHandles(perfil?: ProfileStreamSource | null): {
  twitch: Set<string>;
  kick: Set<string>;
  nick: string;
} {
  const twitch = new Set<string>();
  const kick = new Set<string>();
  if (!perfil) return { twitch, kick, nick: "" };

  for (const c of perfil.cuentas || []) {
    const p = (c.plataforma || "").trim().toLowerCase();
    const h = normalizeChannelHandle(c.handle);
    if (!h) continue;
    if (p === "twitch") twitch.add(h);
    if (p === "kick") kick.add(h);
  }

  for (const [k, raw] of Object.entries(perfil.redes || {})) {
    const p = k.trim().toLowerCase();
    const h = normalizeChannelHandle(raw);
    if (!h) continue;
    if (p === "twitch") twitch.add(h);
    if (p === "kick") kick.add(h);
  }

  const nick = normalizeChannelHandle(perfil.nick);
  return { twitch, kick, nick };
}

/**
 * Encuentra los directos EN VIVO que pertenecen a un jugador en su perfil público o en Sala.
 */
export function findPlayerLiveStreams(
  perfil: ProfileStreamSource | null | undefined,
  channels: readonly LiveChannelItem[],
): LiveChannelItem[] {
  if (!perfil || channels.length === 0) return [];
  const { twitch, kick, nick } = extractProfileStreamHandles(perfil);
  const liveOnly = channels.filter((c) => c.enVivo);
  if (liveOnly.length === 0) return [];

  return liveOnly.filter((c) => {
    const canal = normalizeChannelHandle(c.canal);
    const nombre = normalizeChannelHandle(c.nombre);
    if (c.plataforma === "twitch" && twitch.has(canal)) return true;
    if (c.plataforma === "kick" && kick.has(canal)) return true;
    if (nick && (canal === nick || nombre === nick)) return true;
    return false;
  });
}

export function formatLiveAlertSummary(liveChannels: readonly LiveChannelItem[]): string {
  if (liveChannels.length === 0) return "";
  if (liveChannels.length === 1) {
    const s = liveChannels[0];
    const plat = s.plataforma === "kick" ? "Kick" : "Twitch";
    return `${s.nombre} está en vivo en ${plat}`;
  }
  const firstTwo = liveChannels.slice(0, 2).map((s) => s.nombre).join(", ");
  const rest = liveChannels.length - 2;
  return rest > 0
    ? `${liveChannels.length} canales en vivo ahora: ${firstTwo} y ${rest} más`
    : `${liveChannels.length} canales en vivo ahora: ${firstTwo}`;
}
