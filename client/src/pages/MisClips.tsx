/**
 * Clips de VANTS: solo vídeos subidos a VANTS.
 *   · Desde el launcher VANTS PC (Clipper → clips.vants.cc): la vía principal.
 *   · Subidos desde la web antes del cambio (se siguen mostrando).
 * Los enlaces de YouTube, Twitch, Kick, FACEIT… ya no se publican ni se muestran.
 *   GET  /int/clips/mios        → Mis clips (solo subidos)
 *   POST /int/clips/borrar      → quitar un clip
 *   DELETE /api/clips/featured  → quitar un vídeo de la vitrina antigua
 *   GET  /int/clips/comunidad   → clips públicos de la comunidad (solo subidos)
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { unirMisClips, filterClipsByGame } from "@/lib/clipFiltering";
import { PublicarYoutube } from "@/components/Creditos";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/lib/useApi";
import { filtrosJuegos, opcionesJuegos } from "@/lib/juegos";
import { api, pub } from "@/lib/api";
import { Empty, Skel, ErrorBox, VANTS_LOGO_PNG } from "@/components/ui-vants";
import { useFeedback } from "@/components/FeedbackProvider";
import { gameLabel, hace } from "@/lib/format";

export type Clip = {
  id: string; origen: "vants" | "twitch" | "kick" | "subido"; plataforma: string; url: string; titulo: string | null; juego: string | null;
  miniatura: string | null; embed: string | null; video?: string | null; creado: string; autor: string | null; vistas?: number | null; duracion?: number | null; propio: boolean; publico?: boolean; kv?: boolean;
};

const PLAT: Record<string, string> = { youtube: "YouTube", twitch: "Twitch", kick: "Kick", medal: "Medal", streamable: "Streamable", outplayed: "Outplayed", faceit: "FACEIT", vants: "VANTS" };
const ERR: Record<string, string> = {
  sin_sesion: "Tu sesión expiró. Vuelve a iniciar sesión.",
  no_es_tuyo: "Ese clip lo subió otra cuenta.",
};
/** Clip subido desde el launcher VANTS PC (Clipper Cloud). */
export const esDelLauncher = (c: Pick<Clip, "url" | "video">) => /^https:\/\/clips\.vants\.cc\//.test(c.video || c.url || "");
const mensaje = (e: any) => ERR[e?.code] || "No se pudo completar (" + (e?.code || "error") + ").";

function formatDuracion(sec?: number | null): string {
  if (!sec || !Number.isFinite(sec) || sec <= 0) return "";
  const total = Math.round(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function formatNumCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return n.toLocaleString("es-VE");
}

/* ---------------- Reproductor ---------------- */
function VideoClip({ src, poster }: { src: string; poster?: string | null }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (!/\.m3u8(\?|$)/.test(src) || v.canPlayType("application/vnd.apple.mpegurl")) { v.src = src; v.play().catch(() => {}); return; }
    let hls: any = null;
    import("hls.js").then(({ default: Hls }) => {
      if (!Hls.isSupported()) { v.src = src; return; }
      hls = new Hls({ maxBufferLength: 20 });
      hls.loadSource(src);
      hls.attachMedia(v);
      hls.on(Hls.Events.MANIFEST_PARSED, () => v.play().catch(() => {}));
    });
    return () => { if (hls) hls.destroy(); };
  }, [src]);
  return <video ref={ref} poster={poster || undefined} controls playsInline className="absolute inset-0 w-full h-full bg-black" />;
}

/** Cambiar el juego de un clip propio (POST /int/clips/editar). */
function CambiarJuego({ c }: { c: Clip }) {
  const qc = useQueryClient();
  const [st, setSt] = useState<"idle" | "guardando" | "ok" | "error">("idle");
  const cambiar = async (juego: string) => {
    setSt("guardando");
    try {
      await api("/int/clips/editar", { method: "POST", auth: true, body: { id: c.id, juego } });
      setSt("ok");
      qc.invalidateQueries({ queryKey: ["/int/clips/mios", true] });
      qc.invalidateQueries({ queryKey: ["/int/clips/comunidad", false] });
    } catch { setSt("error"); }
  };
  return (
    <label className="flex items-center gap-2 text-xs muted">
      <span>Juego</span>
      <select className="input" style={{ height: 26, padding: "0 .45rem", fontSize: 11, width: "auto" }} value={c.juego || "otro"} disabled={st === "guardando"} onChange={(e) => cambiar(e.target.value)} data-testid={"juego-clip-" + c.id} aria-label="Cambiar juego del clip">
        {opcionesJuegos().map((j) => <option key={j.value} value={j.value}>{j.label}</option>)}<option value="otro">Otro</option>
      </select>
      {st === "ok" && <span style={{ color: "var(--ok)" }}>OK</span>}
      {st === "error" && <span style={{ color: "#ff5468" }}>Error</span>}
    </label>
  );
}

/** Publica en YouTube un clip subido desde el ordenador (vídeo guardado en VANTS). */
function BotonYoutube({ c }: { c: Clip }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button type="button" className="link-arrow text-xs" onClick={() => setAbierto(true)} data-testid={"youtube-clip-" + c.id}>Subir a YouTube ↗</button>
      {abierto && <PublicarYoutube clip={{ id: c.id, titulo: c.titulo, duracion: c.duracion, video: c.video }} abierto={abierto} onCerrar={() => setAbierto(false)} />}
    </>
  );
}

export function TarjetaClip({ c, onBorrar }: { c: Clip; onBorrar?: (c: Clip) => void }) {
  const [ver, setVer] = useState(false);
  const reproducible = !!(c.embed || c.video);
  const durTxt = formatDuracion(c.duracion);
  const gameTxt = c.juego && c.juego !== "otro" ? gameLabel(c.juego) : null;
  const origenTxt = esDelLauncher(c) ? "VANTS PC" : c.origen === "subido" ? "Web" : PLAT[c.plataforma] || c.plataforma;

  const mediaOverlay = (
    <>
      {c.miniatura ? (
        <img src={c.miniatura} alt={c.titulo || "Clip"} className="v5-clip-thumb-img" loading="lazy" />
      ) : (
        <div className="v5-clip-thumb-empty">
          <img src={pub(VANTS_LOGO_PNG)} alt="" width={40} height={40} style={{ width: 40, height: 40, objectFit: "contain", opacity: 0.72 }} />
        </div>
      )}
      <div className="v5-clip-thumb-scrim" aria-hidden="true" />
      <span className="v5-clip-dur-pill">
        <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        <span className="num">{durTxt || "Clip"}</span>
      </span>
      <span className="v5-clip-hot-pill">
        <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M13.5 2s.5 3.5-2 6c-2.5 2.5-4.5 4.2-4.5 7.5A5.5 5.5 0 0012.5 21a5.5 5.5 0 005.5-5.5c0-3.5-2.5-5.8-3-8.5 0 0-.5 2-2 2.5.5-2.5 1.5-4.5.5-7.5z" />
        </svg>
        <span className="num">{c.vistas != null ? formatNumCompact(c.vistas) : origenTxt}</span>
      </span>
      <span className="v5-clip-play-btn" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
      </span>
      {gameTxt && (
        <span className="v5-clip-game-pill">{gameTxt.toUpperCase()}</span>
      )}
    </>
  );

  return (
    <figure className="v5-clip-card" data-testid={"clip-" + c.id}>
      <div className="v5-clip-thumb">
        {ver && c.video ? (
          <VideoClip src={c.video} poster={c.miniatura} />
        ) : ver && c.embed ? (
          <iframe src={c.embed} title={c.titulo || "Clip"} className="absolute inset-0 w-full h-full" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen />
        ) : reproducible ? (
          <button type="button" className="absolute inset-0 w-full h-full text-left" onClick={() => setVer(true)} aria-label={"Reproducir " + (c.titulo || "clip")}>
            {mediaOverlay}
          </button>
        ) : (
          <a href={c.url} target="_blank" rel="noopener noreferrer" className="absolute inset-0 w-full h-full block" aria-label={"Abrir " + (c.titulo || "clip")}>
            {mediaOverlay}
          </a>
        )}
      </div>

      <figcaption className="v5-clip-body">
        <div className="flex items-start justify-between gap-2">
          <strong className="v5-clip-title line-clamp-2">{c.titulo || "Clip VANTS"}</strong>
          {c.publico === false && <span className="tag shrink-0">Privado</span>}
        </div>

        <div className="v5-clip-meta-row">
          <span className="flex items-center gap-2 min-w-0">
            <span className="v5-clip-av">
              <img src={pub(VANTS_LOGO_PNG)} alt="" width={14} height={14} style={{ width: 14, height: 14, objectFit: "contain" }} />
            </span>
            <span className="truncate font-semibold text-xs text-white/90">{c.autor || "Jugador VANTS"}</span>
          </span>
          <span className="text-[11px] muted shrink-0 num">{hace(c.creado)}</span>
        </div>

        {onBorrar && (c.origen === "vants" || c.origen === "subido") && (
          <div className="pt-2 mt-1 border-t border-white/5 grid gap-2">
            <CambiarJuego c={c} />
            <div className="flex gap-3 items-center flex-wrap">
              {c.origen !== "subido" && (
                <a href={c.url} target="_blank" rel="noopener noreferrer" className="link-arrow text-xs">
                  Abrir en {PLAT[c.plataforma] || "origen"} ↗
                </a>
              )}
              {c.kv && <BotonYoutube c={c} />}
              <button type="button" className="text-xs underline muted ml-auto" onClick={() => onBorrar(c)} data-testid={"borrar-clip-" + c.id}>
                Quitar
              </button>
            </div>
          </div>
        )}
      </figcaption>
    </figure>
  );
}

/* ---------------- Guía: publicar desde VANTS PC ---------------- */
const PASOS: [string, string, string][] = [
  ["01", "Instala VANTS PC", "Un solo instalador con el Clipper incluido. Inicia sesión con tu cuenta de VANTS."],
  ["02", "Graba la jugada", "Pulsa F8 en partida (Instant Replay en GPU) o deja que el Clipper detecte tus clips de Medal."],
  ["03", "Súbelo desde el Launcher", "En «Mis clips» del Launcher pulsa «Subir a VANTS». Elige el juego y si es público."],
  ["04", "Aparece solo", "Se publica en tu biblioteca, en Clips de la comunidad y en el canal de clips de nuestro Discord."],
];

export function GuiaLauncher() {
  return (
    <section className="panel overflow-hidden rounded-2xl" data-testid="guia-launcher">
      <div className="grid lg:grid-cols-[1.1fr_1fr]">
        <div className="panel-pad grid gap-5 content-start" style={{ background: "linear-gradient(135deg, rgba(255,13,46,.14), transparent 60%)" }}>
          <div className="eyebrow">Publicar clips</div>
          <h2 className="d-2">Tus clips se suben desde <span style={{ color: "var(--rojo)" }}>VANTS PC</span></h2>
          <p className="lead">Graba, sube y comparte sin salir del juego. Aquí solo se muestran vídeos reales subidos a VANTS.</p>
          <div className="flex gap-3 flex-wrap">
            <Link href="/clipper" className="btn btn-rojo" data-testid="guia-descargar-pc">Descargar VANTS PC + Clipper</Link>
            <Link href="/clips/biblioteca" className="btn btn-ghost">Ver mi biblioteca</Link>
          </div>
        </div>
        <ol className="grid sm:grid-cols-2 gap-px" style={{ background: "var(--linea-suave)" }}>
          {PASOS.map(([n, t, d]) => (
            <li key={n} className="panel-pad grid gap-2 content-start" style={{ background: "var(--grafito-1)" }}>
              <span className="num text-xs" style={{ color: "var(--rojo)" }}>{n}</span>
              <strong className="d-3">{t}</strong>
              <span className="small muted">{d}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Banner inferior para invitar a creadores a subir clips desde VANTS PC. */
export function BannerCreadorClips() {
  return (
    <div className="v5-clip-creator-banner" data-testid="banner-creador-clips">
      <div className="flex items-center gap-4 min-w-0">
        <span className="v5-pat-idea-ico" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="var(--rojo)">
            <path d="M3 17L5 7l5 5 2-6 2 6 5-5 2 10H3zm1 2h16v2H4v-2z" />
          </svg>
        </span>
        <div className="min-w-0">
          <h3 className="v5-soc-bento-title" style={{ fontSize: "1.15rem" }}>¿QUIERES SER CREADOR DE CONTENIDO?</h3>
          <p className="text-xs muted">Comparte tus clips en VANTS con VANTS PC + Clipper y haz crecer tu comunidad.</p>
        </div>
      </div>
      <Link href="/clipper" className="v5-soc-outline-btn shrink-0">
        <span>Únete ahora</span>
        <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}

/* ---------------- Biblioteca + Explorador ---------------- */
type Mios = { clips: Clip[]; subidos: Clip[]; twitch: Clip[]; kick?: Clip[]; canal_twitch: string | null; canal_kick: string | null; error_twitch: string | null };

function Rejilla({ xs, onBorrar }: { xs: Clip[]; onBorrar?: (c: Clip) => void }) {
  return <div className="v5-clips-grid">{xs.map((c) => <TarjetaClip key={c.id} c={c} onBorrar={onBorrar} />)}</div>;
}

export function MiBiblioteca({ mostrarComunidad = false }: { mostrarComunidad?: boolean }) {
  const { confirm, toast } = useFeedback();
  const qc = useQueryClient();
  const q = useApi<Mios>("/int/clips/mios", { auth: true });
  const comQ = useApi<{ clips: Clip[] }>("/int/clips/comunidad");
  const [filtro, setFiltro] = useState<string>("");
  const [busqueda, setBusqueda] = useState("");
  const [orden, setOrden] = useState<"recientes" | "vistas" | "nombre">("recientes");

  const borrar = async (c: Clip) => {
    const ok = await confirm({ title: "Quitar clip de tu biblioteca", description: `¿Quitar «${c.titulo || "este clip"}» de tu biblioteca?`, confirmLabel: "Quitar clip", danger: true });
    if (!ok) return;
    try {
      if (c.origen === "subido" && !c.kv) await api("/api/clips/featured?id=" + encodeURIComponent(c.id), { method: "DELETE", auth: true });
      else await api("/int/clips/borrar", { method: "POST", auth: true, body: { id: c.id } });
      qc.invalidateQueries({ queryKey: ["/int/clips/mios", true] });
      qc.invalidateQueries({ queryKey: ["/int/clips/comunidad", false] });
      toast({ kind: "ok", title: "Clip quitado de tu biblioteca" });
    } catch (e) { toast({ kind: "error", title: "No se pudo quitar el clip", description: mensaje(e) }); }
  };

  const todosMios = useMemo(() => unirMisClips(q.data?.subidos, q.data?.clips), [q.data?.subidos, q.data?.clips]);
  const todosComunidad = useMemo(() => {
    const byId = new Map<string, Clip>();
    for (const c of [...todosMios, ...(comQ.data?.clips || [])]) {
      if (!byId.has(c.id)) byId.set(c.id, c);
    }
    return Array.from(byId.values());
  }, [todosMios, comQ.data?.clips]);

  const fuente = mostrarComunidad ? todosComunidad : todosMios;
  const totalVistas = useMemo(() => fuente.reduce((acc, c) => acc + (Number(c.vistas) || 0), 0), [fuente]);
  const delLauncher = useMemo(() => fuente.filter(esDelLauncher).length, [fuente]);
  const publicos = useMemo(() => fuente.filter((c) => c.publico !== false).length, [fuente]);

  const filtros = filtrosJuegos();
  const conteosPorJuego = useMemo(() => {
    const map: Record<string, number> = { "": fuente.length };
    for (const fItem of filtros) {
      if (!fItem.v) continue;
      map[fItem.v] = filterClipsByGame(fuente, fItem.v).length;
    }
    return map;
  }, [fuente, filtros]);

  const visibles = useMemo(() => {
    let list = filterClipsByGame(fuente, filtro);
    const term = busqueda.trim().toLowerCase();
    if (term) {
      list = list.filter((c) =>
        (c.titulo || "").toLowerCase().includes(term) ||
        (c.autor || "").toLowerCase().includes(term) ||
        (c.juego || "").toLowerCase().includes(term),
      );
    }
    if (orden === "vistas") {
      return [...list].sort((a, b) => (Number(b.vistas) || 0) - (Number(a.vistas) || 0));
    }
    if (orden === "nombre") {
      return [...list].sort((a, b) => (a.titulo || "").localeCompare(b.titulo || ""));
    }
    return [...list].sort((a, b) => (b.creado || "").localeCompare(a.creado || ""));
  }, [fuente, filtro, busqueda, orden]);

  const cargando = mostrarComunidad ? q.isLoading && comQ.isLoading : q.isLoading;

  return (
    <div id="explora-clips" className="grid gap-8" data-testid="mi-biblioteca">
      {/* ESTADÍSTICAS DE CLIPS */}
      <div className="grid gap-3">
        <div className="v5-pat-sec-head" style={{ marginBottom: 0 }}>
          <span className="v5-pat-bar" aria-hidden="true" />
          <h2 className="v5-pat-sec-title" style={{ fontSize: "1.15rem" }}>ESTADÍSTICAS DE CLIPS</h2>
        </div>
        <dl className="v5-tkpi-grid" data-testid="clips-resumen">
          <div className="v5-tkpi-card">
            <span className="v5-tkpi-ico rojo" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
            </span>
            <div>
              <dd className="v5-tkpi-num num">{formatNumCompact(fuente.length)}</dd>
              <dt className="v5-tkpi-lbl">Clips publicados</dt>
            </div>
          </div>
          <div className="v5-tkpi-card">
            <span className="v5-tkpi-ico rojo" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </span>
            <div>
              <dd className="v5-tkpi-num num">{formatNumCompact(totalVistas)}</dd>
              <dt className="v5-tkpi-lbl">Reproducciones totales</dt>
            </div>
          </div>
          <div className="v5-tkpi-card">
            <span className="v5-tkpi-ico rojo" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
            </span>
            <div>
              <dd className="v5-tkpi-num num">{formatNumCompact(mostrarComunidad ? publicos : delLauncher)}</dd>
              <dt className="v5-tkpi-lbl">{mostrarComunidad ? "Clips públicos" : "Desde VANTS PC"}</dt>
            </div>
          </div>
        </dl>
      </div>

      {/* EXPLORA CLIPS */}
      <section className="grid gap-4" data-testid="mis-clips">
        <div className="v5-pat-sec-head" style={{ marginBottom: 0 }}>
          <span className="v5-pat-bar" aria-hidden="true" />
          <h2 className="v5-pat-sec-title" style={{ fontSize: "1.15rem" }}>
            {mostrarComunidad ? "EXPLORA CLIPS" : "MI BIBLIOTECA DE CLIPS"}
          </h2>
        </div>

        <div className="v5-clip-toolbar">
          <div className="flex gap-1.5 flex-wrap" role="group" aria-label="Filtrar por juego">
            {filtros.map((j) => {
              const count = conteosPorJuego[j.v] ?? 0;
              return (
                <button
                  key={j.v || "todos"}
                  type="button"
                  className={"v5-mem-pill" + (filtro === j.v ? " activo" : "")}
                  aria-pressed={filtro === j.v}
                  onClick={() => setFiltro(j.v)}
                  data-testid={"biblioteca-juego-" + (j.v || "todos")}
                >
                  {j.v ? j.l.toUpperCase() : "TODOS"} ({count})
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="v5-mem-search-wrap" style={{ minWidth: 200 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
              </svg>
              <input
                type="search"
                className="v5-mem-search"
                placeholder="Buscar clips…"
                aria-label="Buscar clips"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                data-testid="input-buscar-clips"
              />
            </div>
            <select
              className="input h-10 w-auto"
              aria-label="Ordenar clips"
              value={orden}
              onChange={(e) => setOrden(e.target.value as "recientes" | "vistas" | "nombre")}
            >
              <option value="recientes">Más recientes</option>
              <option value="vistas">Más vistos</option>
              <option value="nombre">Nombre A-Z</option>
            </select>
          </div>
        </div>

        {cargando ? (
          <Skel h={180} n={2} />
        ) : q.error && !mostrarComunidad ? (
          <ErrorBox error={q.error} what="tu biblioteca" />
        ) : visibles.length === 0 ? (
          <Empty
            code="clips · 0"
            title={filtro || busqueda ? "No hay clips con este filtro" : "Aún no hay clips publicados"}
            text="Graba con F8 en VANTS PC y súbelo desde el Launcher: aparecerá aquí al momento."
            action={
              filtro || busqueda ? (
                <button type="button" className="btn btn-sm" onClick={() => { setFiltro(""); setBusqueda(""); }}>
                  Limpiar filtros
                </button>
              ) : (
                <Link href="/clipper" className="btn btn-sm btn-rojo">Descargar VANTS PC</Link>
              )
            }
          />
        ) : (
          <Rejilla xs={visibles} onBorrar={mostrarComunidad ? undefined : borrar} />
        )}
      </section>

      <BannerCreadorClips />
    </div>
  );
}

/** Clips públicos de la comunidad VANTS (Recientes / Por videojuego). */
export function ClipsComunidad({ juego, mostrarVacio = false }: { juego?: string; mostrarVacio?: boolean }) {
  const q = useApi<{ clips: Clip[] }>("/int/clips/comunidad" + (juego ? "?juego=" + encodeURIComponent(juego) : ""));
  const cs = filterClipsByGame(q.data?.clips, juego);
  if (q.isLoading) return mostrarVacio ? <Skel h={160} n={1} /> : null;
  if (cs.length === 0) {
    if (!mostrarVacio) return null;
    return (
      <div className="mb-8">
        <Empty
          code={"clips · " + (juego || "0")}
          title={juego ? "Todavía no hay clips publicados en esta categoría" : "Todavía no hay clips de la comunidad"}
          text="Los clips se suben desde VANTS PC. Elige este juego al subirlo y aparecerá aquí."
          action={<Link href="/clips/publicar" className="btn btn-sm btn-rojo">Cómo publicar un clip</Link>}
        />
      </div>
    );
  }
  return (
    <section className="grid gap-4 mb-10" data-testid="clips-comunidad">
      <div className="v5-pat-sec-head" style={{ marginBottom: 0 }}>
        <span className="v5-pat-bar" aria-hidden="true" />
        <h2 className="v5-pat-sec-title" style={{ fontSize: "1.15rem" }}>CLIPS DE LA COMUNIDAD VANTS</h2>
      </div>
      <Rejilla xs={cs} />
    </section>
  );
}
