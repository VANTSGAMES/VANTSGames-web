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
import { useEffect, useRef, useState } from "react";
import { unirMisClips } from "@/lib/clipFiltering";
import { PublicarYoutube } from "@/components/Creditos";
import { Link } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/lib/useApi";
import { filtrosJuegos, opcionesJuegos } from "@/lib/juegos";
import { filterClipsByGame } from "@/lib/clipFiltering";
import { api } from "@/lib/api";
import { Empty, Skel, ErrorBox, GameTag } from "@/components/ui-vants";
import { useFeedback } from "@/components/FeedbackProvider";
import { hace } from "@/lib/format";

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
      Juego
      <select className="input" style={{ height: 28, padding: "0 .5rem", fontSize: 12, width: "auto" }} value={c.juego || "otro"} disabled={st === "guardando"} onChange={(e) => cambiar(e.target.value)} data-testid={"juego-clip-" + c.id} aria-label="Cambiar juego del clip">
        {opcionesJuegos().map((j) => <option key={j.value} value={j.value}>{j.label}</option>)}<option value="otro">Otro</option>
      </select>
      {st === "ok" && <span style={{ color: "var(--ok)" }}>Guardado</span>}
      {st === "error" && <span style={{ color: "#ff5468" }}>No se pudo guardar</span>}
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
  return (
    <figure className="panel grid content-start" data-testid={"clip-" + c.id}>
      <div className="relative w-full aspect-video bg-[var(--grafito)] overflow-hidden">
        {ver && c.video ? <VideoClip src={c.video} poster={c.miniatura} /> : ver && c.embed ? (
          <iframe src={c.embed} title={c.titulo || "Clip"} className="absolute inset-0 w-full h-full" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen />
        ) : reproducible ? (
          <button type="button" className="absolute inset-0 w-full h-full grid place-items-center" onClick={() => setVer(true)} aria-label={"Reproducir " + (c.titulo || "clip")}>
            {c.miniatura ? <img src={c.miniatura} alt="" className="absolute inset-0 w-full h-full object-cover" loading="lazy" /> : <span className="absolute inset-0" style={{ background: "linear-gradient(135deg, var(--grafito-2), var(--grafito-3))" }} />}
            <span className="relative" style={{ width: 54, height: 54, background: "var(--rojo)", clipPath: "polygon(0 0, 100% 50%, 0 100%)" }} aria-hidden />
            {c.duracion ? <span className="absolute bottom-2 right-2 num text-xs px-1.5 py-0.5" style={{ background: "rgba(0,0,0,.7)" }}>{Math.round(c.duracion)}s</span> : null}
          </button>
        ) : (
          <a href={c.url} target="_blank" rel="noopener noreferrer" className="absolute inset-0 w-full h-full grid place-items-center" aria-label={"Abrir " + (c.titulo || "clip")}>
            {c.miniatura ? <img src={c.miniatura} alt="" className="absolute inset-0 w-full h-full object-cover" loading="lazy" /> : <span className="absolute inset-0" style={{ background: "linear-gradient(135deg, var(--grafito-2), var(--grafito-3))" }} />}
            <span className="relative" style={{ width: 54, height: 54, background: "var(--rojo)", clipPath: "polygon(0 0, 100% 50%, 0 100%)" }} aria-hidden />
            {c.duracion ? <span className="absolute bottom-2 right-2 num text-xs px-1.5 py-0.5" style={{ background: "rgba(0,0,0,.7)" }}>{Math.round(c.duracion)}s</span> : null}
          </a>
        )}
      </div>
      <figcaption className="p-4 grid gap-1.5">
        <span className="flex gap-1.5 items-center flex-wrap">
          <span className={"tag" + (esDelLauncher(c) ? " tag-rojo" : "")}>{esDelLauncher(c) ? "VANTS PC" : c.origen === "subido" ? "Subido en la web" : PLAT[c.plataforma] || c.plataforma}</span>
          <GameTag g={c.juego === "otro" ? null : c.juego} />
          {(c.origen === "twitch" || c.origen === "kick") && <span className="tag tag-aviso">De tu canal</span>}
          {c.publico === false && <span className="tag">Privado</span>}
        </span>
        <strong className="text-sm line-clamp-2">{c.titulo || "Clip"}</strong>
        <span className="muted text-xs">{c.autor ? c.autor + " · " : ""}{hace(c.creado)}{c.vistas != null ? " · " + c.vistas + " vistas" : ""}</span>
        {onBorrar && (c.origen === "vants" || c.origen === "subido") && <CambiarJuego c={c} />}
        <span className="flex gap-3 items-center mt-1">
          {c.origen !== "subido" && <a href={c.url} target="_blank" rel="noopener noreferrer" className="link-arrow text-xs">Abrir en {PLAT[c.plataforma] || "origen"} ↗</a>}
          {onBorrar && c.kv && <BotonYoutube c={c} />}
          {onBorrar && (c.origen === "vants" || c.origen === "subido") && <button className="text-xs underline muted ml-auto" onClick={() => onBorrar(c)} data-testid={"borrar-clip-" + c.id}>Quitar</button>}
        </span>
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
    <section className="panel overflow-hidden" data-testid="guia-launcher">
      <div className="grid lg:grid-cols-[1.1fr_1fr]">
        <div className="panel-pad grid gap-5 content-start" style={{ background: "linear-gradient(135deg, rgba(255,13,46,.14), transparent 60%)" }}>
          <div className="eyebrow">Publicar clips</div>
          <h2 className="d-2">Tus clips se suben desde <span style={{ color: "var(--rojo)" }}>VANTS PC</span></h2>
          <p className="lead">Graba, sube y comparte sin salir del juego. La web ya no acepta enlaces de YouTube, Twitch o Kick: aquí solo se ven vídeos subidos a VANTS.</p>
          <div className="flex gap-3 flex-wrap">
            <Link href="/apps" className="btn btn-rojo" data-testid="guia-descargar-pc">Descargar VANTS PC + Clipper</Link>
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

/* ---------------- Biblioteca ---------------- */
type Mios = { clips: Clip[]; subidos: Clip[]; twitch: Clip[]; kick?: Clip[]; canal_twitch: string | null; canal_kick: string | null; error_twitch: string | null };

function Rejilla({ xs, onBorrar }: { xs: Clip[]; onBorrar?: (c: Clip) => void }) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{xs.map((c) => <TarjetaClip key={c.id} c={c} onBorrar={onBorrar} />)}</div>;
}

export function MiBiblioteca() {
  const { confirm, toast } = useFeedback();
  const qc = useQueryClient();
  const q = useApi<Mios>("/int/clips/mios", { auth: true });
  const [filtro, setFiltro] = useState<string>("");
  const borrar = async (c: Clip) => {
    const ok = await confirm({ title: "Quitar clip de tu biblioteca", description: `¿Quitar «${c.titulo || "este clip"}» de tu biblioteca?`, confirmLabel: "Quitar clip", danger: true });
    if (!ok) return;
    try {
      if (c.origen === "subido" && !c.kv) await api("/api/clips/featured?id=" + encodeURIComponent(c.id), { method: "DELETE", auth: true });
      else await api("/int/clips/borrar", { method: "POST", auth: true, body: { id: c.id } });
      qc.invalidateQueries({ queryKey: ["/int/clips/mios", true] });
      toast({ kind: "ok", title: "Clip quitado de tu biblioteca" });
    } catch (e) { toast({ kind: "error", title: "No se pudo quitar el clip", description: mensaje(e) }); }
  };
  const f = (xs: Clip[] | undefined) => filterClipsByGame(xs, filtro);
  // Un solo listado: subidos desde VANTS PC y desde la web, del más reciente al más antiguo.
  const misClips = unirMisClips(f(q.data?.subidos), f(q.data?.clips));
  const todos = unirMisClips(q.data?.subidos, q.data?.clips);
  const delLauncher = todos.filter(esDelLauncher).length;
  const publicos = todos.filter((c) => c.publico !== false).length;
  const filtros = filtrosJuegos();
  return (
    <div className="grid gap-8" data-testid="mi-biblioteca">
      {!q.isLoading && !q.error && todos.length > 0 && (
        <dl className="grid grid-cols-3 gap-px panel" style={{ background: "var(--linea-suave)" }} data-testid="clips-resumen">
          {([["Clips", todos.length], ["Desde VANTS PC", delLauncher], ["Públicos", publicos]] as const).map(([l, v]) => (
            <div key={l} className="panel-pad grid gap-1" style={{ background: "var(--grafito-1)" }}><dt className="eyebrow">{l}</dt><dd className="d-2 num">{v}</dd></div>
          ))}
        </dl>
      )}
      <div className="flex gap-1.5 flex-wrap" role="group" aria-label="Filtrar por juego">
        {filtros.map((j) => (
          <button
            key={j.v}
            className={"btn btn-sm " + (filtro === j.v ? "btn-rojo" : "btn-ghost")}
            aria-pressed={filtro === j.v}
            onClick={() => setFiltro(j.v)}
            data-testid={"biblioteca-juego-" + (j.v || "todos")}
          >
            {j.l}
          </button>
        ))}
      </div>
      {q.isLoading ? <Skel h={160} n={2} /> : q.error ? <ErrorBox error={q.error} what="tu biblioteca" /> : (
        <>
          <section className="grid gap-4" data-testid="mis-clips">
            <h2 className="d-3">Mis clips <span className="muted small">({misClips.length})</span></h2>
            {misClips.length === 0
              ? <Empty code="clips · 0" title={filtro ? "No tienes clips de este juego" : "Aún no tienes clips"} text="Graba con F8 en VANTS PC y súbelo desde el Launcher: aparecerá aquí al momento." action={<Link href="/apps" className="btn btn-sm btn-rojo">Descargar VANTS PC</Link>} />
              : <Rejilla xs={misClips} onBorrar={borrar} />}
          </section>
        </>
      )}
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
      <h2 className="d-3">Clips de la comunidad VANTS</h2>
      <Rejilla xs={cs} />
    </section>
  );
}
