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
        <img
          src={c.miniatura}
          alt={c.titulo || "Clip"}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-[#0d0d12]">
          <img src={pub(VANTS_LOGO_PNG)} alt="" width={40} height={40} style={{ width: 40, height: 40, objectFit: "contain", opacity: 0.72 }} />
        </div>
      )}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: "linear-gradient(180deg, rgba(10,10,12,0.12) 0%, rgba(10,10,12,0.18) 55%, rgba(10,10,12,0.84) 100%)" }}
        aria-hidden="true"
      />
      <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-sm border border-white/10 text-[10.5px] font-bold text-white num">
        <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        {durTxt || "Clip"}
      </span>
      <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-sm border border-[#ff0d2e]/35 text-[10.5px] font-bold text-[#ff6b7d] num">
        {c.vistas != null ? `${formatNumCompact(c.vistas)} vistas` : origenTxt}
      </span>
      <span
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full grid place-items-center bg-[#ff0d2e]/90 text-white shadow-[0_0_24px_rgba(255,13,46,0.55)] transition-transform duration-200 group-hover:scale-110"
        aria-hidden="true"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
      </span>
      {gameTxt && (
        <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-sm border border-white/10 text-[10px] font-extrabold uppercase tracking-wider text-white/90">
          {gameTxt}
        </span>
      )}
    </>
  );

  return (
    <figure
      className="group rounded-2xl overflow-hidden border border-white/[0.08] bg-[#111114] hover:border-[#ff0d2e]/45 transition-all flex flex-col m-0"
      data-testid={"clip-" + c.id}
    >
      <div className="relative aspect-video bg-black overflow-hidden">
        {ver && c.video ? (
          <VideoClip src={c.video} poster={c.miniatura} />
        ) : ver && c.embed ? (
          <iframe src={c.embed} title={c.titulo || "Clip"} className="absolute inset-0 w-full h-full" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen />
        ) : reproducible ? (
          <button type="button" className="absolute inset-0 w-full h-full text-left cursor-pointer" onClick={() => setVer(true)} aria-label={"Reproducir " + (c.titulo || "clip")}>
            {mediaOverlay}
          </button>
        ) : (
          <a href={c.url} target="_blank" rel="noopener noreferrer" className="absolute inset-0 w-full h-full block" aria-label={"Abrir " + (c.titulo || "clip")}>
            {mediaOverlay}
          </a>
        )}
      </div>

      <figcaption className="p-4 flex flex-col gap-2.5 flex-1">
        <div className="flex items-start justify-between gap-2">
          <strong className="text-sm font-bold text-white leading-snug line-clamp-2">{c.titulo || "Clip VANTS"}</strong>
          {c.publico === false && (
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white/10 text-white/75 shrink-0">Privado</span>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 mt-auto pt-1">
          <span className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 rounded-full grid place-items-center bg-white/[0.06] border border-white/10 shrink-0">
              <img src={pub(VANTS_LOGO_PNG)} alt="" width={13} height={13} style={{ width: 13, height: 13, objectFit: "contain" }} />
            </span>
            <span className="truncate font-semibold text-xs text-white/85">{c.autor || "Jugador VANTS"}</span>
          </span>
          <span className="text-[11px] text-white/45 shrink-0 num">{hace(c.creado)}</span>
        </div>

        {onBorrar && (c.origen === "vants" || c.origen === "subido") && (
          <div className="pt-2.5 mt-1 border-t border-white/[0.07] grid gap-2">
            <CambiarJuego c={c} />
            <div className="flex gap-3 items-center flex-wrap">
              {c.origen !== "subido" && (
                <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-[#ff4d63] hover:underline">
                  Abrir en {PLAT[c.plataforma] || "origen"} ↗
                </a>
              )}
              {c.kv && <BotonYoutube c={c} />}
              <button type="button" className="text-xs text-white/55 hover:text-[#ff4d63] underline ml-auto cursor-pointer" onClick={() => onBorrar(c)} data-testid={"borrar-clip-" + c.id}>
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
    <section
      className="rounded-2xl overflow-hidden border border-white/[0.08] bg-[#111114]"
      data-testid="guia-launcher"
    >
      <div className="grid lg:grid-cols-[1.05fr_1fr]">
        <div
          className="p-6 sm:p-7 grid gap-4 content-center"
          style={{ background: "radial-gradient(85% 95% at 15% 15%, rgba(255,13,46,0.18), transparent 65%)" }}
        >
          <span className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#ff4d63]">
            PUBLICAR CLIPS · VANTS PC
          </span>
          <h2 className="d-2 m-0">
            Sube tus jugadas desde <span className="text-[#ff0d2e]">VANTS PC</span>
          </h2>
          <p className="text-sm text-white/65 m-0 leading-relaxed">
            Graba con F8 sin afectar FPS y publica tus mejores jugadas directo en la vitrina de la comunidad y tu perfil público.
          </p>
          <div className="flex gap-3 flex-wrap pt-1">
            <Link
              href="/perfil/ajustes"
              className="px-4 py-2.5 rounded-lg bg-[#ff0d2e] text-white text-xs font-extrabold uppercase tracking-wider hover:brightness-110 transition-all"
              data-testid="guia-descargar-pc"
            >
              Configurar canales
            </Link>
            <Link
              href="/clips/biblioteca"
              className="px-4 py-2.5 rounded-lg bg-white/[0.05] border border-white/10 text-white text-xs font-bold hover:bg-white/[0.09] transition-colors"
            >
              Ver mi biblioteca
            </Link>
          </div>
        </div>
        <ol className="grid sm:grid-cols-2 gap-3 p-5 sm:p-6 bg-[#0d0d11] border-t lg:border-t-0 lg:border-l border-white/[0.07] list-none m-0">
          {PASOS.map(([n, t, d]) => (
            <li key={n} className="rounded-xl border border-white/[0.06] bg-[#141419] p-4 grid gap-1.5 content-start">
              <span className="num text-[11px] font-extrabold text-[#ff4d63]">{n}</span>
              <strong className="text-sm font-bold text-white">{t}</strong>
              <span className="text-xs text-white/60 leading-relaxed">{d}</span>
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
    <div
      className="rounded-2xl border border-white/[0.08] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4"
      style={{
        background: "linear-gradient(120deg, #131318 0%, #190d12 100%)",
      }}
      data-testid="banner-creador-clips"
    >
      <div className="flex items-center gap-4 min-w-0">
        <span
          className="w-11 h-11 rounded-xl grid place-items-center bg-[#ff0d2e]/15 border border-[#ff0d2e]/35 text-[#ff4d63] shrink-0"
          aria-hidden="true"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <path d="M3 17L5 7l5 5 2-6 2 6 5-5 2 10H3zm1 2h16v2H4v-2z" />
          </svg>
        </span>
        <div className="min-w-0">
          <h3 className="text-base font-extrabold tracking-wide uppercase text-white m-0">
            ¿QUIERES DESTACAR COMO CREADOR?
          </h3>
          <p className="text-xs text-white/60 m-0 mt-0.5">
            Conecta tu canal de YouTube, Twitch o Kick y haz crecer tu comunidad con VANTS Creator.
          </p>
        </div>
      </div>
      <Link
        href="/membresias"
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#ff0d2e] text-white text-xs font-extrabold uppercase tracking-wider hover:brightness-110 transition-all shrink-0"
      >
        <span>Ver VANTS Creator</span>
        <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}

/* ---------------- Biblioteca + Explorador ---------------- */
type Mios = { clips: Clip[]; subidos: Clip[]; twitch: Clip[]; kick?: Clip[]; canal_twitch: string | null; canal_kick: string | null; error_twitch: string | null };

function Rejilla({ xs, onBorrar }: { xs: Clip[]; onBorrar?: (c: Clip) => void }) {
  return <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{xs.map((c) => <TarjetaClip key={c.id} c={c} onBorrar={onBorrar} />)}</div>;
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
    <div id="explora-clips" className="grid gap-6" data-testid="mi-biblioteca">
      {/* KPIs modernos de Clips */}
      <dl className="grid gap-4 sm:grid-cols-3 m-0" data-testid="clips-resumen">
        <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4 flex items-center gap-3.5">
          <span className="w-10 h-10 rounded-xl grid place-items-center bg-[#ff0d2e]/15 border border-[#ff0d2e]/35 text-[#ff4d63] shrink-0" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
          </span>
          <div>
            <dd className="text-xl font-extrabold text-white num m-0">{formatNumCompact(fuente.length)}</dd>
            <dt className="text-xs text-white/55">Clips publicados</dt>
          </div>
        </div>
        <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4 flex items-center gap-3.5">
          <span className="w-10 h-10 rounded-xl grid place-items-center bg-[#ff0d2e]/15 border border-[#ff0d2e]/35 text-[#ff4d63] shrink-0" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </span>
          <div>
            <dd className="text-xl font-extrabold text-white num m-0">{formatNumCompact(totalVistas)}</dd>
            <dt className="text-xs text-white/55">Reproducciones totales</dt>
          </div>
        </div>
        <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4 flex items-center gap-3.5">
          <span className="w-10 h-10 rounded-xl grid place-items-center bg-[#14f1c9]/12 border border-[#14f1c9]/30 text-[#14f1c9] shrink-0" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          </span>
          <div>
            <dd className="text-xl font-extrabold text-white num m-0">{formatNumCompact(mostrarComunidad ? publicos : delLauncher)}</dd>
            <dt className="text-xs text-white/55">{mostrarComunidad ? "Clips públicos" : "Desde VANTS PC"}</dt>
          </div>
        </div>
      </dl>

      {/* EXPLORA CLIPS */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#111114] p-5 sm:p-6 grid gap-5" data-testid="mis-clips">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-[#ff4d63]">
              GALERÍA DE HIGHLIGHTS
            </span>
            <h2 className="d-3 m-0 mt-0.5">
              {mostrarComunidad ? "Explora clips de la comunidad" : "Mi biblioteca de clips"}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              className="h-9 px-3 rounded-lg bg-[#0d0d11] border border-white/10 text-xs text-white placeholder:text-white/40 focus:border-[#ff0d2e] outline-none min-w-[190px]"
              placeholder="Buscar clips o autor…"
              aria-label="Buscar clips"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              data-testid="input-buscar-clips"
            />
            <select
              className="h-9 px-3 rounded-lg bg-[#0d0d11] border border-white/10 text-xs text-white focus:border-[#ff0d2e] outline-none"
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

        <div className="flex gap-1.5 flex-wrap" role="group" aria-label="Filtrar por juego">
          {filtros.map((j) => {
            const count = conteosPorJuego[j.v] ?? 0;
            const active = filtro === j.v;
            return (
              <button
                key={j.v || "todos"}
                type="button"
                className={
                  "px-3 py-1.5 rounded-lg text-[11px] font-extrabold uppercase tracking-wider border transition-colors cursor-pointer " +
                  (active
                    ? "bg-[#ff0d2e] border-[#ff0d2e] text-white"
                    : "bg-white/[0.03] border-white/[0.08] text-white/65 hover:text-white hover:border-white/20")
                }
                aria-pressed={active}
                onClick={() => setFiltro(j.v)}
                data-testid={"biblioteca-juego-" + (j.v || "todos")}
              >
                {j.v ? j.l : "Todos"} ({count})
              </button>
            );
          })}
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
                <Link href="/clips/publicar" className="btn btn-sm btn-rojo">Cómo subir clips</Link>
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
      <div className="flex items-center justify-between gap-2">
        <h2 className="d-3 m-0">Clips de la comunidad VANTS</h2>
      </div>
      <Rejilla xs={cs} />
    </section>
  );
}
