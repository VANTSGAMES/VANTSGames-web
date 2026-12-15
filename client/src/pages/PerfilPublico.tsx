/**
 * Fichas públicas de VANTS (vants-integraciones):
 *   GET /int/jugadores        → una entrada por persona (Sala → Cuentas registradas)
 *   GET /int/u/<pid>          → perfil principal de la cuenta (ranking, sala, roster)
 *   GET /int/roster-oficial   → equipo VANTS; el dueño lo edita con POST /int/roster-oficial/*
 */
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useParams } from "wouter";
import { PanelFortnite, type StatsFortnite } from "@/components/Fortnite";
import { useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/lib/useApi";
import { api, pub } from "@/lib/api";
import { PageHead, Section, Empty, Skel, ErrorBox, GameTag, Initials, AvatarImg, VANTS_DEFAULT_BANNER, VANTS_LOGO_PNG } from "@/components/ui-vants";
import { useAuth } from "@/lib/auth";
import { useFeedback } from "@/components/FeedbackProvider";
import { NivelFaceit } from "./PerfilFaceit";
import { TarjetaClip, type Clip } from "./MisClips";
import { FotoEquipo, useRol, mensajeError } from "./Vants";
import { fecha } from "@/lib/format";
import { FilaInsignias, SelloAvatar, AvatarConInsignia, useCatalogoInsignias, Insignia3D } from "@/components/Insignia3D";
import { useVitrinaGuardada } from "@/components/VitrinaInsignias";
import { JUEGOS, filtrosJuegos, nombreJuego, opcionesJuegos } from "@/lib/juegos";
import { computeAchievementPercent } from "@/lib/competitive";
import { normalizeText } from "@/lib/discovery";
import { BanderaPais } from "@/components/BanderaPais";
import { AlertaLiveRoja, ReproductorEnVivo, useDirectosLive } from "@/components/DirectosLive";
import { findPlayerLiveStreams, type LiveChannelItem } from "@/lib/liveStreams";
import { DISCORD_VANTS } from "./Juegos";
import {
  DEFAULT_COUNTRY_CODE,
  formatJoinDateEs,
  getCountryInfo,
  getGrantedBadges,
  getSavedPlayerAvatar,
  mergeSalaAccounts,
  normalizeCountryCode,
  resolveAvatarBadge,
  splitProfileAccountsAndSocials,
  type SalaRawAccount,
  type SalaRawRosterPlayer,
} from "@/lib/playerProfileMeta";

type JugadorLista = SalaRawAccount;
type Perfil = {
  pid: string; nick: string; avatar: string | null; fundador: boolean; xp: number; desde: string | null; sello?: string | null; insignias?: string[];
  banner?: string | null; redes?: Record<string, string> | null;
  faceit: { nick: string; nivel: number | null; elo: number | null; partidas: number | null; winrate: number | null; kd: number | null; pais: string | null; url: string } | null;
  valorant: { riot: string | null; tier: string | null; tier_id: number | null; rr: number | null; icono: string | null; pico: string | null; fuente?: string | null; region?: string | null; actualizado?: string | null } | null;
  cuentas: { plataforma: string; handle: string; id?: string | null; url?: string | null }[];
  equipos: { slug: string; nombre: string; tag: string | null; juego: string | null; logo_url: string | null; rol: string; oficial: boolean }[];
  logros: { faceit: number; valorant: number; total: number };
  fortnite?: { nombre: string | null; stats: StatsFortnite | null; error_stats: string | null } | null;
  clips: Clip[];
};

/* Iconos de marcas (client/public/brand) para cuentas y redes. */
const LOGO: Record<string, string> = {
  twitch: "brand/logo-twitch.svg", kick: "brand/logo-kick.svg", youtube: "brand/logo-youtube.svg", x: "brand/logo-x.svg",
  tiktok: "brand/logo-tiktok.svg", instagram: "brand/logo-instagram.svg", steam: "brand/logo-steam.svg",
  riot: "brand/logo-riot.svg", epic: "brand/logo-epic.svg",
  discord: "brand/logo-discord.png", faceit: "brand/logo-faceit.png",
};
const IconoMarca = ({ plataforma, size = 14 }: { plataforma: string; size?: number }) =>
  LOGO[plataforma] ? <img src={pub(LOGO[plataforma])} alt="" width={size} height={size} style={{ width: size, height: size }} loading="lazy" /> : null;

/** URL de una red social: si el valor es un enlace se usa tal cual; si es usuario se construye. */
const urlRed = (k: string, v: string): string | null => {
  if (/^https?:\/\//i.test(v)) return v;
  const bases: Record<string, string> = {
    twitch: "https://www.twitch.tv/", kick: "https://kick.com/", youtube: "https://www.youtube.com/@", x: "https://x.com/",
    tiktok: "https://www.tiktok.com/@", instagram: "https://www.instagram.com/",
  };
  return bases[k] ? bases[k] + v.replace(/^@/, "") : null;
};

function Avatar({ src, nombre, size }: { src: string | null; nombre: string; size: number }) {
  return <AvatarImg src={src} name={nombre} size={size} />;
}

/* ---------------- Sala → Cuentas registradas ---------------- */
const MEM_PAGE_SIZE = 12;

export function CuentasRegistradas({ extraJugadores = [], loadingExtra = false }: { extraJugadores?: SalaRawRosterPlayer[]; loadingExtra?: boolean }) {
  const { status, user } = useAuth();
  const q = useApi<{ jugadores: JugadorLista[] }>("/int/jugadores");
  const perfilPropio = useApi<{ nickname: string | null }>("/api/account/perfil", { auth: true, enabled: status === "autenticado" });
  const { liveChannels } = useDirectosLive();
  const [busqueda, setBusqueda] = useState("");
  const [rolFiltro, setRolFiltro] = useState<"todos" | "fundadores" | "jugadores" | "elo">("todos");
  const [juego, setJuego] = useState("");
  const [page, setPage] = useState(1);
  const savedAvatar = getSavedPlayerAvatar(user?.sub);
  const vitrina = useVitrinaGuardada(user?.sub);
  const myNick = (perfilPropio.data?.nickname || user?.nickname || user?.name || "").trim();

  const xs = useMemo(
    () =>
      mergeSalaAccounts({
        accounts: q.data?.jugadores || [],
        rosterPlayers: extraJugadores,
        currentUser: {
          authenticated: status === "autenticado",
          sub: user?.sub,
          nick: myNick,
          savedAvatar,
          accountPicture: user?.picture,
          preferredBadge: vitrina[0] || null,
        },
      }),
    [q.data?.jugadores, extraJugadores, status, user, myNick, savedAvatar, vitrina],
  );

  const visibles = useMemo(() => {
    const query = normalizeText(busqueda);
    return xs.filter((c) => {
      if (rolFiltro === "fundadores" && !c.fundador) return false;
      if (rolFiltro === "jugadores" && c.fundador) return false;
      if (rolFiltro === "elo" && c.elo == null) return false;
      if (juego && c.gameSlug !== juego) return false;
      if (!query) return true;
      const hay = normalizeText(
        [
          c.nick,
          c.elo != null ? String(c.elo) : "",
          c.fundador ? "fundador" : "jugador",
          c.rol || "",
          c.pais || "",
          c.gameName || "",
        ].join(" "),
      );
      return hay.includes(query);
    });
  }, [xs, busqueda, rolFiltro, juego]);

  const totalPages = Math.max(1, Math.ceil(visibles.length / MEM_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = visibles.slice((currentPage - 1) * MEM_PAGE_SIZE, currentPage * MEM_PAGE_SIZE);

  if (q.isLoading && loadingExtra && xs.length === 0) return <Skel n={2} />;
  if (q.error && xs.length === 0) return <ErrorBox error={q.error} what="las cuentas" onRetry={() => q.refetch()} />;
  if (!xs.length) return <Empty code="cuentas · 0" title="Sin cuentas públicas" />;
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="v5-rk-eyebrow">Plataforma</div>
          <h2 className="v5-mem-title">
            CUENTAS <span style={{ color: "var(--rojo)" }}>REGISTRADAS</span>
          </h2>
          <p className="small muted mt-1">Explora y encuentra a todos los miembros de la comunidad VANTS.</p>
        </div>
        <div className="v5-mem-count">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
          </svg>
          <div>
            <div className="v5-mem-count-n num">{xs.length.toLocaleString("es-VE")}</div>
            <div className="text-[11px] muted leading-none">Miembros</div>
          </div>
        </div>
      </div>

      <div className="v5-mem-toolbar">
        <div className="v5-mem-search-wrap">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            className="v5-mem-search"
            placeholder="Buscar jugador por nick, rol o ELO…"
            aria-label="Buscar cuenta registrada"
            value={busqueda}
            onChange={(e) => { setBusqueda(e.target.value); setPage(1); }}
            data-testid="input-buscar-cuenta"
          />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por categoría">
          {([
            ["todos", "Todos"],
            ["fundadores", "Fundadores"],
            ["jugadores", "Jugadores"],
            ["elo", "Con ELO"],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={"v5-mem-pill" + (rolFiltro === id && !juego ? " activo" : "")}
              aria-pressed={rolFiltro === id && !juego}
              onClick={() => { setRolFiltro(id); setJuego(""); setPage(1); }}
            >
              {label}
            </button>
          ))}
          {filtrosJuegos().filter((j) => j.v).slice(0, 4).map((j) => (
            <button
              key={j.v}
              type="button"
              className={"v5-mem-pill" + (juego === j.v ? " activo" : "")}
              aria-pressed={juego === j.v}
              onClick={() => { setJuego(juego === j.v ? "" : j.v); setRolFiltro("todos"); setPage(1); }}
            >
              {j.l}
            </button>
          ))}
        </div>
      </div>

      {visibles.length === 0 ? (
        <Empty
          code="cuentas · filtro"
          title="Ningún jugador coincide con tu búsqueda"
          action={<button type="button" className="btn btn-sm" onClick={() => { setBusqueda(""); setRolFiltro("todos"); setJuego(""); setPage(1); }}>Limpiar filtros</button>}
        />
      ) : (
        <div className="v5-mem-grid" data-testid="cuentas-registradas">
          {pageItems.map((c) => {
            const liveHit = findPlayerLiveStreams({ nick: c.nick }, liveChannels)[0];
            const countryCode = normalizeCountryCode(c.pais) || DEFAULT_COUNTRY_CODE;
            const countryName = getCountryInfo(countryCode)?.name || c.pais || "LATAM";
            const rolLabel = c.fundador ? "Fundador" : c.rol || "Jugador";
            return (
              <Link
                key={c.key}
                href={c.href}
                className={"v5-mem-card" + (liveHit ? " live" : "")}
                data-testid={"cuenta-" + c.key}
              >
                <span
                  className={"v5-mem-status" + (liveHit ? " live" : "")}
                  title={liveHit ? "En vivo ahora" : "Miembro VANTS"}
                  aria-hidden="true"
                />
                <div className="flex items-center gap-3.5 min-w-0">
                  <AvatarConInsignia src={c.avatar} name={c.nick} size={54} badge={c.sello} badgeSize={24} />
                  <div className="min-w-0 grow">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-bold text-base truncate text-white">{c.nick}</span>
                      {c.fundador && (
                        <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-label="Verificado" className="shrink-0">
                          <circle cx="10" cy="10" r="8.5" fill="#7c3aed" />
                          <path d="M6.5 10.2L8.9 12.6L13.8 7.6" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span className={"v5-mem-role" + (c.fundador ? " fundador" : "")}>{rolLabel}</span>
                      {liveHit && (
                        <span className="tag tag-rojo shrink-0" style={{ fontSize: 10, height: 19, padding: "0 6px" }} data-testid={"sala-live-" + c.key}>
                          <span className="dot-live" /> LIVE
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs muted">
                  <BanderaPais code={countryCode} size={18} />
                  <span className="truncate">{countryName}</span>
                  {c.gameName && <span className="opacity-60">· {c.gameName}</span>}
                </div>

                <div className="v5-mem-card-foot">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="v5-mem-stat">
                      <strong className="num">{c.xp.toLocaleString("es-VE")}</strong>
                      <span>XP</span>
                    </div>
                    {c.elo != null && (
                      <div className="v5-mem-stat">
                        <strong className="num">{c.elo.toLocaleString("es-VE")}</strong>
                        <span>ELO</span>
                      </div>
                    )}
                    {c.nivel ? <NivelFaceit n={c.nivel} size={22} /> : null}
                  </div>
                  <span className="v5-mem-ver">Ver perfil →</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-1.5">
          <button type="button" className="v5-page-btn" disabled={currentPage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} aria-label="Anterior">‹</button>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" className={"v5-page-btn" + (n === currentPage ? " activo" : "")} onClick={() => setPage(n)}>{n}</button>
          ))}
          <button type="button" className="v5-page-btn" disabled={currentPage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} aria-label="Siguiente">›</button>
        </div>
      )}

      <div className="v5-mem-discord">
        <div className="flex items-center gap-3.5 min-w-0">
          <img src={pub(VANTS_LOGO_PNG)} alt="" width={34} height={34} className="shrink-0" style={{ objectFit: "contain" }} />
          <div className="min-w-0">
            <div className="v5-soc-bento-title">ÚNETE A NUESTRA COMUNIDAD</div>
            <p className="text-xs muted">Conecta con jugadores, arma equipo y compite en VANTS.</p>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="v5-mem-disc-badge" aria-hidden="true">
            <img src={pub("brand/logo-discord-blanco.png")} alt="" width={20} height={20} />
          </span>
          <a href={DISCORD_VANTS} target="_blank" rel="noopener noreferrer" className="v5-soc-outline-btn">
            <span>Entrar a Discord</span>
            <span aria-hidden="true">→</span>
          </a>
        </div>
      </div>
    </div>
  );
}

/* ---------------- /u/:pid ---------------- */
const RED: Record<string, { l: string; url?: (h: string, id?: string | null) => string | null }> = {
  twitch: { l: "Twitch", url: (h) => "https://www.twitch.tv/" + encodeURIComponent(h) },
  kick: { l: "Kick", url: (h) => "https://kick.com/" + encodeURIComponent(h) },
  youtube: { l: "YouTube" }, x: { l: "X" }, tiktok: { l: "TikTok" }, instagram: { l: "Instagram" },
  steam: {
    l: "Steam",
    url: (h, id) => {
      const sid = String(id || "").trim();
      if (/^\d{15,20}$/.test(sid)) return "https://steamcommunity.com/profiles/" + sid;
      if (h && !/^STEAM:/i.test(h)) return "https://steamcommunity.com/id/" + encodeURIComponent(h);
      return null;
    },
  },
  discord: {
    l: "Discord",
    url: (_h, id) => {
      const did = String(id || "").trim();
      return /^\d{15,22}$/.test(did) ? "https://discord.com/users/" + did : null;
    },
  },
  faceit: { l: "FACEIT", url: (h) => "https://www.faceit.com/es/players/" + encodeURIComponent(h) },
};

export function PerfilPublicoPagina() {
  const { pid } = useParams<{ pid: string }>();
  const { user } = useAuth();
  const vitrina = useVitrinaGuardada(user?.sub);
  const { toast } = useFeedback();
  // Los id públicos son 16 caracteres hexadecimales: otra cosa es un enlace roto, no un error del servicio.
  const pidValido = /^[0-9a-f]{16}$/.test(pid || "");
  const q = useApi<{ perfil: Perfil }>(pidValido ? "/int/u/" + pid : null);
  const { channels: liveCatalog } = useDirectosLive();
  const [bannerError, setBannerError] = useState(false);
  const [watchingStream, setWatchingStream] = useState<LiveChannelItem | null>(null);
  const perfilData = q.data?.perfil;
  const playerLive = useMemo(
    () => findPlayerLiveStreams(perfilData, liveCatalog),
    [perfilData, liveCatalog],
  );

  useEffect(() => {
    setBannerError(false);
    setWatchingStream(null);
  }, [perfilData?.banner, pid]);

  useEffect(() => {
    if (!perfilData) return;
    const title = `${perfilData.nick} — Perfil VANTS GAMES`;
    document.title = title;
    const og = document.querySelector('meta[property="og:title"]');
    if (og) og.setAttribute("content", title);
    const tw = document.querySelector('meta[name="twitter:title"]');
    if (tw) tw.setAttribute("content", title);
  }, [perfilData]);

  if (!pidValido) return <div className="wrap py-16"><Empty code="404 · jugador" title="Este jugador no existe" action={<Link href="/clasificacion" className="link-arrow">Ver clasificación →</Link>} /></div>;
  if (q.isLoading) return <div className="wrap py-16"><Skel n={4} /></div>;
  if (q.error) return <div className="wrap py-16">{q.error.status === 404 || q.error.status === 401 ? <Empty code="404 · jugador" title="Este jugador no existe" action={<Link href="/clasificacion" className="link-arrow">Ver clasificación →</Link>} /> : <ErrorBox error={q.error} what="el perfil" onRetry={() => q.refetch()} />}</div>;
  const p = perfilData!;
  const f = p.faceit, v = p.valorant;
  const isOwnProfile = Boolean(
    user &&
      (user.sub === p.pid ||
        ((user.nickname || user.name || "").trim().toLowerCase() === p.nick.trim().toLowerCase())),
  );
  const baseInsignias = getGrantedBadges({
    apiBadges: p.insignias,
    fundador: p.fundador,
    sello: p.sello,
    registered: true,
  });
  const insigniasPublicas =
    isOwnProfile && vitrina.length > 0
      ? [...vitrina, ...baseInsignias.filter((c) => !vitrina.includes(c))]
      : baseInsignias;
  const selloAvatar = resolveAvatarBadge({
    preferredBadge: isOwnProfile ? vitrina[0] : null,
    sello: p.sello,
    fundador: p.fundador,
    conseguidas: insigniasPublicas,
    registered: true,
  });
  const { cuentasJuego, redesSociales } = splitProfileAccountsAndSocials(p.cuentas, p.redes);
  const logrosPct = computeAchievementPercent(p.logros.total, 1000);
  const winrateClamped = f?.winrate != null ? Math.max(0, Math.min(100, f.winrate)) : null;

  const compartirPerfil = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.clipboard && url) {
        await navigator.clipboard.writeText(url);
        toast({ kind: "ok", title: "Enlace del perfil copiado", description: `Ya puedes compartir la ficha de ${p.nick}.` });
      } else {
        toast({ kind: "info", title: "Copia la dirección desde tu navegador", description: url });
      }
    } catch {
      toast({ kind: "info", title: "Enlace listo para compartir", description: url });
    }
  };

  return (
    <div className="wrap pt-6 pb-20 grid gap-6" data-testid="perfil-publico-nuevo">
      {/* Cabecera moderna estilo ficha competitiva */}
      <header className="rounded-2xl overflow-hidden border border-white/[0.08] bg-[#111114] shadow-2xl">
        <div className="relative overflow-hidden h-44 sm:h-52">
          <img
            src={p.banner && !bannerError ? p.banner : pub(VANTS_DEFAULT_BANNER)}
            alt=""
            className="absolute inset-0 w-full h-full object-cover"
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => { if (p.banner && !bannerError) setBannerError(true); }}
            data-testid="perfil-publico-banner-img"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(10,10,12,0.28) 0%, rgba(17,17,20,0.68) 58%, #111114 100%)",
            }}
          />
          <div className="relative z-10 flex items-center justify-between gap-3 p-4 sm:p-5">
            <Link
              href="/clasificacion"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/55 backdrop-blur-md border border-white/10 text-xs font-bold text-white/85 hover:text-white hover:border-white/25 transition-colors"
            >
              ← Clasificación
            </Link>
            <button
              type="button"
              onClick={compartirPerfil}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#ff0d2e] text-white text-xs font-extrabold uppercase tracking-wider hover:brightness-110 transition-all cursor-pointer"
              data-testid="button-compartir-perfil"
            >
              Compartir perfil
            </button>
          </div>
        </div>

        <div className="relative z-10 px-5 sm:px-7 pb-6 -mt-14 flex flex-col sm:flex-row sm:items-end gap-5">
          <span
            className="relative inline-block shrink-0 rounded-2xl overflow-visible"
            style={{
              border: playerLive.length > 0 ? "3px solid #ff0d2e" : "3px solid #111114",
              boxShadow: playerLive.length > 0 ? "0 0 26px rgba(255,13,46,0.48)" : "0 14px 32px rgba(0,0,0,0.6)",
            }}
          >
            <Avatar
              src={isOwnProfile ? (getSavedPlayerAvatar(user?.sub) || p.avatar || user?.picture || null) : p.avatar}
              nombre={p.nick}
              size={112}
            />
            <SelloAvatar s={selloAvatar} size={40} />
          </span>

          <div className="min-w-0 grow grid gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#ff4d63]">
                {p.fundador ? "Fundador de VANTS" : "Jugador VANTS"}
              </span>
              {p.fundador && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-[#ff0d2e]/15 border border-[#ff0d2e]/40 text-[#ff5c72]">
                  Fundador
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-white/[0.05] border border-white/[0.08] text-white/85 num">
                {p.xp.toLocaleString("es-VE")} XP
              </span>
              {p.desde && (
                <span
                  className="px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-white/[0.04] border border-white/[0.07] text-white/70"
                  data-testid="perfil-publico-fecha-union"
                >
                  Se unió a VANTS el {formatJoinDateEs(p.desde) || fecha(p.desde)}
                </span>
              )}
            </div>

            <h1 className="d-1 flex flex-wrap items-center gap-3 m-0" data-testid="perfil-publico-nick">
              <span>{p.nick}</span>
              <BanderaPais code={normalizeCountryCode(f?.pais) || DEFAULT_COUNTRY_CODE} size={30} />
              {playerLive.length > 0 && (
                <button
                  type="button"
                  onClick={() => setWatchingStream(playerLive[0])}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ff0d2e] text-white text-xs font-extrabold uppercase tracking-wider cursor-pointer hover:brightness-110 transition-all"
                  data-testid="perfil-publico-live-tag"
                >
                  <span className="dot-live" /> EN VIVO · {playerLive[0].plataforma === "kick" ? "KICK" : "TWITCH"}
                </button>
              )}
            </h1>

            {(cuentasJuego.length > 0 || redesSociales.length > 0) && (
              <div className="flex flex-wrap gap-2 pt-1">
                {cuentasJuego.map((c) => {
                  const r = RED[c.plataforma];
                  const label = (r?.l || c.plataforma) + (c.plataforma === "steam" || !c.handle ? "" : " · " + c.handle);
                  const u = c.url || r?.url?.(c.handle, c.id) || null;
                  const cls =
                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#171820] border border-white/[0.08] text-xs font-semibold text-white/85";
                  return u ? (
                    <a
                      key={c.plataforma}
                      href={u}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cls + " hover:border-[#ff0d2e]/50 hover:text-white transition-colors"}
                      title={"Ver perfil en " + (r?.l || c.plataforma)}
                      data-testid={"perfil-cuenta-" + c.plataforma}
                    >
                      <IconoMarca plataforma={c.plataforma} />
                      <span>{label}</span>
                      <span aria-hidden="true" className="opacity-55">↗</span>
                    </a>
                  ) : (
                    <span key={c.plataforma} className={cls} data-testid={"perfil-cuenta-" + c.plataforma}>
                      <IconoMarca plataforma={c.plataforma} />
                      <span>{label}</span>
                    </span>
                  );
                })}
                {redesSociales.length > 0 && (
                  <div className="flex flex-wrap gap-2" data-testid="perfil-redes">
                    {redesSociales.map(({ plataforma, valor }) => {
                      const u = urlRed(plataforma, valor);
                      const cls =
                        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-xs font-semibold text-white/80";
                      const contenido = (
                        <>
                          <IconoMarca plataforma={plataforma} size={14} />
                          <span>{valor}</span>
                        </>
                      );
                      return u ? (
                        <a
                          key={plataforma}
                          href={u}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={cls + " hover:border-[#ff0d2e]/50 hover:text-white transition-colors"}
                        >
                          {contenido}
                        </a>
                      ) : (
                        <span key={plataforma} className={cls}>
                          {contenido}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Alerta y reproductor en vivo */}
      {playerLive.length > 0 && (
        <div className="grid gap-4">
          <AlertaLiveRoja
            channels={playerLive}
            context="perfil"
            onWatchInVants={(s) => setWatchingStream(s)}
          />
          {watchingStream && (
            <ReproductorEnVivo stream={watchingStream} onClose={() => setWatchingStream(null)} />
          )}
        </div>
      )}

      {/* Métricas competitivas (3 tarjetas) */}
      <div className="grid gap-5 md:grid-cols-3">
        <article
          className="rounded-2xl border border-white/[0.08] bg-[#111114] p-5 grid gap-4 content-start"
          data-testid="perfil-publico-faceit"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#ff4d63]">FACEIT · CS2</span>
            {f && <span className="text-[11px] text-white/50 font-semibold">Verificado</span>}
          </div>
          {f ? (
            <>
              <a
                href={f.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 hover:text-[#ff4d63] transition-colors"
              >
                <NivelFaceit n={f.nivel} size={42} />
                <span className="d-2 truncate">{f.nick}</span>
              </a>
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-white/50">ELO</div>
                  <div className="num text-base font-extrabold text-white mt-0.5">{f.elo ?? "—"}</div>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-white/50">Partidas</div>
                  <div className="num text-base font-extrabold text-white mt-0.5">{f.partidas ?? "—"}</div>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-white/50">K/D</div>
                  <div className="num text-base font-extrabold text-white mt-0.5">{f.kd != null ? f.kd.toFixed(2) : "—"}</div>
                </div>
              </div>
              {winrateClamped != null && (
                <div className="grid gap-1.5 pt-2 border-t border-white/[0.07]" data-testid="perfil-winrate-bar">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-white/60">Victorias</span>
                    <span className="num font-bold" style={{ color: winrateClamped >= 50 ? "#14f1c9" : "#fff" }}>
                      {winrateClamped}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full overflow-hidden bg-white/[0.07]" aria-hidden="true">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${winrateClamped}%`, background: winrateClamped >= 50 ? "#14f1c9" : "#ff0d2e" }}
                    />
                  </div>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-white/50 m-0">Sin cuenta de FACEIT vinculada.</p>
          )}
        </article>

        <article
          className="rounded-2xl border border-white/[0.08] bg-[#111114] p-5 grid gap-4 content-start"
          data-testid="perfil-publico-valorant"
        >
          <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#ff4d63]">VALORANT</span>
          {v && (v.tier || v.riot) ? (
            <div className="flex items-center gap-3.5">
              {v.icono && <img src={v.icono} alt="" width={52} height={52} className="shrink-0" />}
              <div className="min-w-0 grid gap-0.5">
                <div className="d-2 truncate">{v.tier || "Sin rango"}</div>
                <div className="text-xs text-white/70 truncate">
                  {v.rr != null ? `${v.rr} RR` : ""}
                  {v.riot ? (v.rr != null ? " · " : "") + v.riot : ""}
                </div>
                {v.pico && <div className="text-[11px] text-white/50">Pico: {v.pico}</div>}
                {v.tier && v.fuente === "valotracker" && (
                  <div className="text-[11px] text-white/45">
                    Fuente: VantsTracker{v.region ? " · " + v.region.toUpperCase() : ""}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-white/50 m-0">Sin rango de VALORANT conectado.</p>
          )}
        </article>

        <article
          className="rounded-2xl border border-white/[0.08] bg-[#111114] p-5 grid gap-3 content-start"
          data-testid="perfil-publico-logros"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#ff4d63]">LOGROS</span>
            <span className="text-xs font-bold text-[#14f1c9] num">{logrosPct}%</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="d-1 num">{p.logros.total}</span>
            <span className="text-xs text-white/45">/ 1000</span>
          </div>
          <div className="h-2 w-full rounded-full overflow-hidden bg-white/[0.07]" aria-hidden="true" data-testid="perfil-logros-bar">
            <div className="h-full rounded-full bg-[#ff0d2e]" style={{ width: `${logrosPct}%` }} />
          </div>
          <div className="text-xs text-white/60">
            {p.logros.faceit} de FACEIT · {p.logros.valorant} de VALORANT
          </div>
        </article>

        {p.fortnite && (
          <div className="md:col-span-3">
            <PanelFortnite c={{ vinculada: true, ...p.fortnite }} />
          </div>
        )}
      </div>

      {/* Insignias */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#111114] p-5 sm:p-6 grid gap-4" data-testid="perfil-publico-insignias">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-[#ff4d63]">
              {insigniasPublicas.length} CONSEGUIDAS
            </span>
            <h2 className="d-3 m-0 mt-0.5">Insignias del jugador</h2>
          </div>
          <Link href="/clasificacion" className="text-xs font-bold text-white/70 hover:text-[#ff4d63] transition-colors">
            Ver clasificación y logros →
          </Link>
        </div>
        <FilaInsignias codes={insigniasPublicas} size={76} vacio="Este jugador todavía no tiene insignias." />
        <ConcederInsignias pid={p.pid} tiene={insigniasPublicas} />
      </section>

      {/* Equipos */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#111114] p-5 sm:p-6 grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-[#ff4d63]">
              {p.equipos.length} {p.equipos.length === 1 ? "EQUIPO" : "EQUIPOS"}
            </span>
            <h2 className="d-3 m-0 mt-0.5">Equipos</h2>
          </div>
          <Link href="/mi-equipo" className="text-xs font-bold text-white/70 hover:text-[#ff4d63] transition-colors">
            Ir a Mi equipo →
          </Link>
        </div>
        {p.equipos.length === 0 ? (
          <p className="text-sm text-white/50 m-0">Este jugador aún no forma parte de un equipo.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {p.equipos.map((e) => (
              <Link
                key={e.slug + e.rol}
                href="/mi-equipo"
                className="p-4 rounded-xl border border-white/[0.07] bg-white/[0.02] hover:border-[#ff0d2e]/45 hover:bg-white/[0.04] flex items-center gap-3.5 transition-all"
              >
                <Avatar src={e.logo_url} nombre={e.tag || e.nombre} size={50} />
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">{e.nombre}</div>
                  <div className="text-xs text-white/60 flex gap-1.5 items-center flex-wrap mt-1">
                    {e.oficial && (
                      <span className="px-1.5 py-0.5 rounded bg-[#ff0d2e]/15 text-[#ff5c72] text-[10px] font-bold">
                        Roster oficial
                      </span>
                    )}
                    <GameTag g={e.juego} />
                    <span>{e.rol}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Clips públicos */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#111114] p-5 sm:p-6 grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-[#ff4d63]">
              {p.clips.length} CLIPS PÚBLICOS
            </span>
            <h2 className="d-3 m-0 mt-0.5">Highlights del jugador</h2>
          </div>
          <Link href="/clips" className="text-xs font-bold text-white/70 hover:text-[#ff4d63] transition-colors">
            Explorar todos los clips →
          </Link>
        </div>
        {p.clips.length === 0 ? (
          <p className="text-sm text-white/50 m-0">Sin clips públicos todavía.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {p.clips.map((c) => <TarjetaClip key={c.id} c={c} />)}
          </div>
        )}
      </section>
    </div>
  );
}

/** Solo el dueño: conceder o retirar insignias por invitación (SOCIO, PARTNER, CREATOR, VERIFIED, CHAMPION). */
function ConcederInsignias({ pid, tiene }: { pid: string; tiene: string[] }) {
  const rol = useRol();
  const cat = useCatalogoInsignias();
  const qc = useQueryClient();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (!rol.data?.owner) return null;
  const manuales = (cat.data?.catalogo || []).filter((b) => b.manual);
  if (!manuales.length) return null;
  async function cambiar(code: string, quitar: boolean) {
    setOcupado(code); setErr(null);
    try {
      await api("/int/insignias/conceder", { method: "POST", auth: true, body: { pid, code, quitar } });
      await qc.invalidateQueries({ queryKey: ["/int/u/" + pid, false] });
      qc.invalidateQueries({ queryKey: ["/int/insignias", false] });
      qc.invalidateQueries({ queryKey: ["/int/insignias/mias", true] });
    } catch (e) { setErr(mensajeError(e)); } finally { setOcupado(null); }
  }
  return (
    <div className="border-t pt-4 grid gap-3" style={{ borderColor: "var(--linea-suave)" }} data-testid="conceder-insignias">
      <div className="eyebrow">Dueño · conceder insignias por invitación</div>
      <div className="flex flex-wrap gap-2">
        {manuales.map((b) => {
          const ya = tiene.includes(b.code);
          return (
            <button key={b.code} type="button" disabled={ocupado === b.code} onClick={() => cambiar(b.code, ya)} className={"btn btn-sm " + (ya ? "btn-ghost" : "btn-rojo")} title={ya ? "Retirar" : "Conceder"}>
              <Insignia3D d={b} size={22} /> {ya ? "Retirar " : "Dar "}{b.nombre}
            </button>
          );
        })}
      </div>
      <p className="text-xs muted">Las de plan (PRO, PLUS, CREATOR) también se ponen solas al comprar. Si el jugador ya cumple el requisito automático, retirar la manual no la quita.</p>
      {err && <p className="small" style={{ color: "var(--rojo)" }}>{err}</p>}
    </div>
  );
}

/* ---------------- /equipo-vants ---------------- */
type Roster = {
  equipo: { slug: string; nombre: string; tag: string | null; juego: string | null; region: string | null; logo_url: string | null } | null;
  jugadores: { id: string; nombre: string; rol: string | null; juego: string | null; pais: string | null; orden: number; pid: string | null; avatar: string | null; cuenta: string | null; faceit: { nivel: number | null; elo: number | null; nick: string } | null }[];
};

function EditorEquipo({ r, onOk }: { r: Roster; onOk: () => void }) {
  const [f, setF] = useState({ nombre: r.equipo?.nombre || "VANTS", tag: r.equipo?.tag || "VTS", juego: r.equipo?.juego || "", region: r.equipo?.region || "LATAM" });
  const [st, setSt] = useState<{ k: "idle" | "enviando" | "ok" | "error"; m?: string }>({ k: "idle" });
  const set = (k: keyof typeof f) => (e: any) => setF({ ...f, [k]: e.target.value });
  const enviar = async (e: FormEvent) => {
    e.preventDefault(); setSt({ k: "enviando" });
    try { await api("/int/roster-oficial/equipo", { method: "POST", auth: true, body: f }); setSt({ k: "ok", m: "Equipo guardado." }); onOk(); }
    catch (err) { setSt({ k: "error", m: mensajeError(err) }); }
  };
  return (
    <form onSubmit={enviar} className="panel panel-pad grid gap-3 content-start" data-testid="form-roster-equipo">
      <h3 className="d-3">Datos del equipo</h3>
      <div className="grid grid-cols-2 gap-3">
        <div className="field"><label htmlFor="ro-n">Nombre</label><input id="ro-n" className="input" required maxLength={40} value={f.nombre} onChange={set("nombre")} /></div>
        <div className="field"><label htmlFor="ro-t">Tag</label><input id="ro-t" className="input" maxLength={5} value={f.tag} onChange={set("tag")} /></div>
        <div className="field"><label htmlFor="ro-j">Juego principal</label><select id="ro-j" className="input" value={f.juego} onChange={set("juego")}>{opcionesJuegos().map((j) => <option key={j.value} value={j.value}>{j.label}</option>)}</select></div>
        <div className="field"><label htmlFor="ro-r">Región</label><input id="ro-r" className="input" maxLength={40} value={f.region} onChange={set("region")} /></div>
      </div>
      <div className="flex items-center gap-3"><button className="btn btn-rojo" disabled={st.k === "enviando"}>{st.k === "enviando" ? "Guardando…" : "Guardar equipo"}</button>{st.m && <span className="small" style={{ color: st.k === "error" ? "#ff5468" : "var(--ok)" }}>{st.m}</span>}</div>
    </form>
  );
}

const VACIO = { id: "", nombre: "", rol: "Jugador", juego: "valorant", pais: "", pid: "", orden: "0" };
function EditorJugador({ inicial, onOk, onCancelar }: { inicial?: Roster["jugadores"][number]; onOk: () => void; onCancelar?: () => void }) {
  const cuentas = useApi<{ jugadores: JugadorLista[] }>("/int/jugadores");
  const [f, setF] = useState(inicial ? { id: inicial.id, nombre: inicial.nombre, rol: inicial.rol || "Jugador", juego: inicial.juego || "valorant", pais: inicial.pais || "", pid: inicial.pid || "", orden: String(inicial.orden || 0) } : VACIO);
  const [st, setSt] = useState<{ k: "idle" | "enviando" | "error"; m?: string }>({ k: "idle" });
  const set = (k: keyof typeof f) => (e: any) => setF({ ...f, [k]: e.target.value });
  const enviar = async (e: FormEvent) => {
    e.preventDefault(); setSt({ k: "enviando" });
    try { await api("/int/roster-oficial/jugador", { method: "POST", auth: true, body: { ...f, orden: Number(f.orden) || 0 } }); if (!inicial) setF(VACIO); setSt({ k: "idle" }); onOk(); }
    catch (err) { setSt({ k: "error", m: mensajeError(err) }); }
  };
  return (
    <form onSubmit={enviar} className="panel panel-pad grid gap-3 content-start" data-testid={"form-roster-jugador" + (inicial ? "-" + inicial.id : "")}>
      <h3 className="d-3">{inicial ? "Editar jugador" : "Añadir jugador"}</h3>
      <div className="grid grid-cols-2 gap-3">
        <div className="field col-span-2"><label>Cuenta VANTS (opcional)</label>
          <select className="input" value={f.pid} onChange={(e) => { const c = (cuentas.data?.jugadores || []).find((x) => x.pid === e.target.value); setF({ ...f, pid: e.target.value, nombre: f.nombre || (c ? c.nick : "") }); }}>
            <option value="">Sin cuenta vinculada</option>
            {(cuentas.data?.jugadores || []).map((c) => <option key={c.pid} value={c.pid}>{c.nick}{c.elo != null ? " · " + c.elo + " ELO" : ""}</option>)}
          </select>
          <span className="text-xs muted">Si eliges su cuenta, la tarjeta abre su perfil y muestra su nivel de FACEIT.</span>
        </div>
        <div className="field"><label>Nombre en el roster</label><input className="input" required minLength={2} maxLength={32} value={f.nombre} onChange={set("nombre")} /></div>
        <div className="field"><label>Rol</label><input className="input" maxLength={32} value={f.rol} onChange={set("rol")} placeholder="IGL, Entry, AWP, Coach…" /></div>
        <div className="field"><label>Juego</label><select className="input" value={f.juego} onChange={set("juego")}>{opcionesJuegos().map((j) => <option key={j.value} value={j.value}>{j.label}</option>)}</select></div>
        <div className="field"><label>País</label><input className="input" maxLength={40} value={f.pais} onChange={set("pais")} /></div>
        <div className="field"><label>Orden</label><input className="input" type="number" min={0} max={99} value={f.orden} onChange={set("orden")} /></div>
      </div>
      <div className="flex items-center gap-3 flex-wrap">
        <button className="btn btn-rojo" disabled={st.k === "enviando"}>{st.k === "enviando" ? "Guardando…" : inicial ? "Guardar" : "Añadir al roster"}</button>
        {onCancelar && <button type="button" className="btn btn-ghost" onClick={onCancelar}>Cancelar</button>}
        {st.k === "error" && <span className="small" style={{ color: "#ff5468" }}>{st.m}</span>}
      </div>
    </form>
  );
}

export function RosterOficialPagina() {
  const { confirm, toast } = useFeedback();
  const qc = useQueryClient();
  const q = useApi<Roster>("/int/roster-oficial");
  const rol = useRol();
  const owner = !!rol.data?.owner;
  const [editar, setEditar] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ k: "ok" | "error"; m: string } | null>(null);
  const refrescar = () => { qc.invalidateQueries({ queryKey: ["/int/roster-oficial", false] }); qc.invalidateQueries({ queryKey: ["/api/teams/vants", false] }); };
  const quitar = async (id: string) => {
    const ok = await confirm({ title: "Quitar del roster oficial", description: "¿Quitar a este jugador del roster oficial de VANTS?", confirmLabel: "Quitar jugador", danger: true });
    if (!ok) return;
    try { await api("/int/roster-oficial/quitar", { method: "POST", auth: true, body: { id } }); refrescar(); toast({ kind: "ok", title: "Jugador quitado del roster" }); }
    catch (e) { toast({ kind: "error", title: "No se pudo quitar del roster", description: mensajeError(e) }); }
  };
  if (q.isLoading) return <div className="wrap py-16"><Skel n={4} /></div>;
  if (q.error) return <div className="wrap py-16"><ErrorBox error={q.error} what="el roster oficial" onRetry={() => q.refetch()} /></div>;
  const r = q.data!;
  const e = r.equipo;
  const porJuego = JUEGOS.map((d) => ({ g: d.slug, xs: r.jugadores.filter((j) => j.juego === d.slug) })).filter((x) => x.xs.length);
const fueraRegistro = Array.from(new Set(r.jugadores.map((j) => j.juego).filter((g): g is string => !!g && !JUEGOS.some((d) => d.slug === g)))).map((g) => ({ g, xs: r.jugadores.filter((j) => j.juego === g) }));
porJuego.push(...fueraRegistro);
  return (
    <>
      <header className="border-b" style={{ borderColor: "var(--linea-suave)", background: "var(--grafito-1)" }}>
        <div className="wrap py-12 flex flex-wrap items-end gap-6">
          {owner ? <FotoEquipo e={{ slug: "vants", nombre: e?.nombre || "VANTS", tag: e?.tag || "VTS", logo_url: e?.logo_url, capitan: true }} size={96} onCambio={(m) => { setAviso(m); refrescar(); }} /> : e?.logo_url ? <img src={e.logo_url} alt="" width={96} height={96} className="chamfer object-cover" style={{ width: 96, height: 96 }} /> : <Initials name={e?.tag || "VTS"} size={96} />}
          <div className="min-w-0 grow">
            <div className="eyebrow mb-2">Roster oficial</div>
            <h1 className="d-1">{e?.nombre || "Equipo VANTS"}</h1>
            <div className="flex flex-wrap gap-1.5 mt-3">{e?.tag && <span className="tag">{e.tag}</span>}{e?.juego ? <GameTag g={e.juego} /> : <><GameTag g="valorant" /><GameTag g="cs2" /></>}{e?.region && <span className="tag">{e.region}</span>}</div>
            {aviso && <p className="small mt-2" style={{ color: aviso.k === "error" ? "#ff5468" : "var(--ok)" }}>{aviso.m}</p>}
          </div>
          {owner && <button className={"btn " + (editar ? "btn-ghost" : "btn-rojo")} onClick={() => setEditar(!editar)} data-testid="button-editar-roster">{editar ? "Terminar edición" : "Editar roster"}</button>}
        </div>
      </header>
      {owner && editar && (
        <div className="wrap pt-8 grid gap-4 lg:grid-cols-2 items-start">
          <EditorEquipo r={r} onOk={refrescar} />
          <EditorJugador onOk={refrescar} />
        </div>
      )}
      {r.jugadores.length === 0 ? (
        <div className="wrap py-10"><Empty code="roster · 0" title="El roster oficial todavía no está publicado" text={owner ? "Pulsa «Editar roster» y añade a los jugadores del equipo VANTS." : "Cuando la organización publique la plantilla aparecerá aquí."} action={<Link href="/mi-equipo" className="link-arrow">Ir a Mi equipo →</Link>} /></div>
      ) : porJuego.map(({ g, xs }) => (
        <Section key={g} title={nombreJuego(g)} eyebrow={xs.length + " jugadores"}>
          <div className="grid-auto grid sm:grid-cols-2 lg:grid-cols-4">
            {xs.map((j) => editando === j.id ? (
              <div key={j.id} className="sm:col-span-2"><EditorJugador inicial={j} onOk={() => { setEditando(null); refrescar(); }} onCancelar={() => setEditando(null)} /></div>
            ) : (
              <div key={j.id} className="p-5 grid gap-3 content-start" data-testid={"roster-" + j.id}>
                {j.pid ? (
                  <Link href={"/u/" + j.pid} className="grid gap-3 hover:text-[var(--rojo)]"><Avatar src={j.avatar} nombre={j.nombre} size={56} /><div><div className="d-2">{j.nombre}</div><div className="small muted mt-1">{j.rol || "Jugador"}{j.pais ? " · " + j.pais : ""}</div></div></Link>
                ) : (
                  <><Avatar src={j.avatar} nombre={j.nombre} size={56} /><div><div className="d-2">{j.nombre}</div><div className="small muted mt-1">{j.rol || "Jugador"}{j.pais ? " · " + j.pais : ""}</div></div></>
                )}
                {j.faceit && <div className="flex items-center gap-2 small"><NivelFaceit n={j.faceit.nivel} size={24} /><span className="num">{j.faceit.elo ?? "—"} ELO</span></div>}
                {owner && editar && <div className="flex gap-3 text-xs"><button className="underline" onClick={() => setEditando(j.id)}>Editar</button><button className="underline muted" onClick={() => quitar(j.id)}>Quitar</button></div>}
              </div>
            ))}
          </div>
        </Section>
      ))}
    </>
  );
}

/* ---------------- Circuito → Equipos: equipos de FACEIT ---------------- */
type EquipoFc = {
  id: string; nombre: string; tag: string | null; avatar: string | null; url: string; lider: string | null;
  jugadores: { id: string; nickname: string; avatar: string | null; nivel: number | null; elo: number | null; pais: string | null; lider: boolean; url: string }[];
  estadisticas: { partidas: number | null; winrate: number | null; racha: number | null } | null;
};
export function EquiposFaceitCircuito() {
  const q = useApi<{ equipos: EquipoFc[] }>("/int/equipos-faceit");
  const xs = q.data?.equipos || [];
  if (q.isLoading) return <Skel n={2} />;
  if (q.error) return <ErrorBox error={q.error} what="los equipos de FACEIT" onRetry={() => q.refetch()} />;
  if (!xs.length) return <Empty code="faceit · 0" title="Ningún jugador VANTS tiene equipo en FACEIT" text="Vincula tu equipo en Mi perfil → Mis equipos." />;
  return (
    <div className="grid gap-4 lg:grid-cols-2" data-testid="equipos-faceit">
      {xs.map((t) => (
        <article key={t.id} className="panel">
          <a href={t.url} target="_blank" rel="noopener noreferrer" className="p-5 flex items-center gap-4 border-b hover:bg-[var(--grafito-2)] transition-colors" style={{ borderColor: "var(--linea-suave)" }}>
            <Avatar src={t.avatar} nombre={t.tag || t.nombre} size={56} />
            <div className="min-w-0 grow">
              <div className="d-3 truncate">{t.nombre}</div>
              <div className="flex flex-wrap gap-1.5 mt-1">{t.tag && <span className="tag">{t.tag}</span>}<span className="tag">FACEIT · CS2</span>{t.estadisticas?.partidas != null && <span className="tag">{t.estadisticas.partidas} partidas</span>}{t.estadisticas?.winrate != null && <span className="tag">{t.estadisticas.winrate} % victorias</span>}</div>
            </div>
            <span className="small muted shrink-0">FACEIT →</span>
          </a>
          <ul className="divide-y" style={{ borderColor: "var(--linea-suave)" }}>
            {t.jugadores.map((j) => (
              <li key={j.id}>
                <a href={j.url} target="_blank" rel="noopener noreferrer" className="px-5 py-3 flex items-center gap-3 hover:bg-[var(--grafito-2)] transition-colors">
                  <Avatar src={j.avatar} nombre={j.nickname} size={32} />
                  <span className="font-semibold truncate">{j.nickname}</span>
                  {j.lider && <span className="tag tag-rojo">Líder</span>}
                  {j.pais && <span className="text-xs muted uppercase">{j.pais}</span>}
                  <span className="ml-auto flex items-center gap-2 small"><span className="num muted">{j.elo ?? "—"} ELO</span><NivelFaceit n={j.nivel} size={24} /></span>
                </a>
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}
