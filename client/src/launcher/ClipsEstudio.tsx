import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { openInApp } from "./vantsApi";
import "./clipsEstudio.css";

/*
 * Copia de VANTS-desktop apps/web/src/components/ClipsEstudio.tsx para vants.cc.
 * Dentro de VANTS PC usa el puente del escritorio (Clipper, voz de Windows); en la web
 * reproduce los clips subidos y el comando «saca clip» usa el reconocimiento de voz del navegador.
 */
interface ClipperPrefs {
  autoIniciar: boolean; modo: "instant-replay" | "valorant" | "open"; detenerAlSalir: boolean; notificarClips: boolean;
  vozActiva?: boolean;
}
type NubeEntrada = { youtube?: string | null };
type ClipperStatus = {
  installed?: boolean; running?: boolean; prefs?: ClipperPrefs;
  puente?: { instantReplay?: { hotkey?: string; activo?: boolean; duracionSeg?: number } };
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Escritorio = Record<string, any>;

function rutaAUrlArchivo(ruta: string): string {
  const normal = ruta.replace(/\\/g, "/");
  const conBarra = normal.startsWith("/") ? normal : "/" + normal;
  return "file://" + encodeURI(conBarra).replace(/#/g, "%23").replace(/\?/g, "%3F");
}

/** Reconocimiento de voz del navegador (Chrome y Edge) para «saca clip» en la web. */
type Reconocedor = { lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null };
function crearReconocedor(): Reconocedor | null {
  const w = window as unknown as { SpeechRecognition?: new () => Reconocedor; webkitSpeechRecognition?: new () => Reconocedor };
  const C = w.SpeechRecognition || w.webkitSpeechRecognition;
  return C ? new C() : null;
}
const normalizar = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const ES_SACA_CLIP = (t: string) => /\b(saca|sacar|saca el|haz|hazme)\s+(un\s+|el\s+)?(clip|clic|clips)\b/.test(normalizar(t));

function useVozWeb(activa: boolean, onClip: (texto: string) => void, onError: (msg: string) => void) {
  const [escuchando, setEscuchando] = useState(false);
  const [oido, setOido] = useState("");
  const cb = useRef({ onClip, onError });
  cb.current = { onClip, onError };
  useEffect(() => {
    if (!activa) return;
    const rec = crearReconocedor();
    if (!rec) { cb.current.onError("Este navegador no reconoce voz. Usa Chrome o Edge."); return; }
    let vivo = true;
    rec.lang = "es-ES";
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (!r.isFinal) continue;
        const texto = r[0].transcript.trim();
        setOido(texto);
        if (ES_SACA_CLIP(texto)) cb.current.onClip(texto);
      }
    };
    rec.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      vivo = false;
      setEscuchando(false);
      cb.current.onError(e.error === "not-allowed" || e.error === "service-not-allowed" ? "Permiso de micrófono denegado" : e.error === "network" ? "El reconocimiento de voz del navegador no está disponible ahora" : "La voz se detuvo (" + e.error + ")");
    };
    rec.onend = () => { if (vivo) { try { rec.start(); } catch { /* ya activo */ } } else setEscuchando(false); };
    try { rec.start(); setEscuchando(true); } catch { setEscuchando(false); }
    return () => { vivo = false; rec.onend = null; try { rec.stop(); } catch { /* parado */ } setEscuchando(false); };
  }, [activa]);
  return { escuchando, oido };
}

/** Clip tal como lo muestra el launcher (locales del PC y de la comunidad). */
export interface ClipEstudio {
  id: string;
  title: string;
  game: string;
  author: string;
  when: string;
  ts: number;
  thumb: string | null;
  source: "local" | "comunidad";
  path?: string;
  /** Vídeo subido (clips.vants.cc): se reproduce aquí mismo. */
  video?: string | null;
  badge: string;
  onPlay: () => void;
}


interface Props {
  locales: ClipEstudio[];
  comunidad: ClipEstudio[];
  /** Tamaño de cada clip local, por ruta (bytes). */
  tamanos: Record<string, number>;
  favs: string[];
  onFav: (id: string) => void;
  nube: Record<string, NubeEntrada>;
  onSubir: (ruta: string, youtube: boolean) => void;
  onToast: (msg: string) => void;
  /** Pestaña de la página de VALORANT: todos, solo los del PC o solo comunidad. */
  filtro?: string;
}

const gb = (b: number) => (b >= 1_073_741_824 ? (b / 1_073_741_824).toFixed(1) + " GB" : (b / 1_048_576).toFixed(0) + " MB");
const reloj = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00");

const IcoCompartir = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M14 5v4C7 10 4 14 3 19c2.5-3.5 6-5.1 11-5.1V18l7-6.5L14 5z" /></svg>
);
const IcoMontaje = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12" />
  </svg>
);
const IcoDescargar = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" /></svg>
);
const IcoCorazon = ({ lleno }: { lleno: boolean }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill={lleno ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" aria-hidden>
    <path d="M12 21s-7.5-4.6-9.5-9.3C1.1 8.3 3.3 5 6.6 5c2 0 3.4 1.1 5.4 3 2-1.9 3.4-3 5.4-3 3.3 0 5.5 3.3 4.1 6.7C19.5 16.4 12 21 12 21z" />
  </svg>
);
const IcoPlay = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M7 4.5v15l13-7.5z" /></svg>;
const IcoPausa = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M6 4h4v16H6zm8 0h4v16h-4z" /></svg>;
const IcoVolumen = ({ mudo }: { mudo: boolean }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
    {mudo ? <path d="m17 9 5 6m0-6-5 6" /> : <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />}
  </svg>
);
const IcoPantalla = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></svg>
);
const IcoMic = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </svg>
);
const IcoOnda = () => (
  <svg width="30" height="30" viewBox="0 0 30 30" fill="currentColor" aria-hidden>
    {[3, 8, 13, 18, 23].map((x, i) => <rect key={x} x={x} y={[11, 6, 3, 7, 12][i]} width="3" height={[8, 18, 24, 16, 6][i]} rx="1.5" />)}
  </svg>
);

/** Reproductor del clip destacado con los controles del diseño (barra, tiempo, volumen, pantalla completa). */
function Reproductor({ clip }: { clip: ClipEstudio }) {
  const ref = useRef<HTMLVideoElement>(null);
  const caja = useRef<HTMLDivElement>(null);
  const [play, setPlay] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);
  const [mudo, setMudo] = useState(false);
  const [fallo, setFallo] = useState(false);
  const src = clip.source === "local" && clip.path ? rutaAUrlArchivo(clip.path) : clip.video || null;

  useEffect(() => { setPlay(false); setT(0); setDur(0); setFallo(false); }, [clip.id]);

  const alternar = () => {
    const v = ref.current;
    if (!v) return clip.onPlay();
    if (v.paused) void v.play().catch(() => setFallo(true));
    else v.pause();
  };
  const saltar = (e: React.MouseEvent<HTMLDivElement>) => {
    const v = ref.current;
    if (!v || !dur) return;
    const r = e.currentTarget.getBoundingClientRect();
    v.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * dur;
  };
  const completa = () => {
    const el = caja.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.();
  };
  const pct = dur ? (t / dur) * 100 : 0;

  return (
    <div className="ce-player" ref={caja}>
      {src && !fallo ? (
        <video
          ref={ref}
          src={src}
          poster={clip.thumb || undefined}
          preload="metadata"
          muted={mudo}
          onClick={alternar}
          onPlay={() => setPlay(true)}
          onPause={() => setPlay(false)}
          onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setDur(e.currentTarget.duration)}
          onError={() => setFallo(true)}
        />
      ) : clip.thumb ? (
        <img src={clip.thumb} alt={clip.title} onClick={clip.onPlay} />
      ) : (
        <div className="ce-player-vacio" onClick={clip.onPlay}>{fallo ? "No se pudo reproducir aquí · pulsa para abrirlo" : "Pulsa para ver el clip"}</div>
      )}
      {!(src && !fallo) && (
        <button type="button" className="ce-play-grande" aria-label="Ver clip" onClick={clip.onPlay}><IcoPlay /></button>
      )}
      {src && !fallo && <div className="ce-controles">
        <button type="button" className="ce-ctrl" aria-label={play ? "Pausar" : "Reproducir"} onClick={alternar}>{play ? <IcoPausa /> : <IcoPlay />}</button>
        <div className="ce-barra" onClick={saltar} role="slider" aria-label="Posición" aria-valuemin={0} aria-valuemax={Math.round(dur)} aria-valuenow={Math.round(t)}>
          <div className="ce-barra-llena" style={{ width: `${pct}%` }} />
          <div className="ce-barra-pomo" style={{ left: `${pct}%` }} />
        </div>
        <span className="ce-tiempo">{reloj(t)} / {reloj(dur)}</span>
        <button type="button" className="ce-ctrl" aria-label={mudo ? "Activar sonido" : "Silenciar"} onClick={() => setMudo((m) => !m)}><IcoVolumen mudo={mudo} /></button>
        <button type="button" className="ce-ctrl" aria-label="Pantalla completa" onClick={completa}><IcoPantalla /></button>
      </div>}
    </div>
  );
}

/** Prueba real del micrófono: nivel de entrada en vivo con el dispositivo elegido. */
function useMedidorMic(deviceId: string, sensibilidad: number) {
  const [nivel, setNivel] = useState(0);
  const [activo, setActivo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const parar = useRef<() => void>(() => {});

  const detener = useCallback(() => { parar.current(); parar.current = () => {}; setActivo(false); setNivel(0); }, []);
  const probar = useCallback(async () => {
    detener();
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: deviceId ? { deviceId: { exact: deviceId } } : true });
      const ctx = new AudioContext();
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.fftSize);
      let raf = 0;
      const tick = () => {
        an.getByteTimeDomainData(buf);
        let pico = 0;
        for (const v of buf) pico = Math.max(pico, Math.abs(v - 128));
        setNivel(Math.min(1, (pico / 128) * (sensibilidad / 50)));
        raf = requestAnimationFrame(tick);
      };
      tick();
      const fin = window.setTimeout(() => detener(), 12_000);
      parar.current = () => { cancelAnimationFrame(raf); clearTimeout(fin); stream.getTracks().forEach((tr) => tr.stop()); void ctx.close(); };
      setActivo(true);
    } catch (e) {
      setError((e as Error)?.name === "NotAllowedError" ? "Permiso de micrófono denegado" : "No se pudo abrir el micrófono");
    }
  }, [deviceId, sensibilidad, detener]);

  useEffect(() => detener, [detener]);
  return { nivel, activo, error, probar, detener };
}

export function ClipsEstudio({ locales, comunidad, tamanos, favs, onFav, nube, onSubir, onToast, filtro }: Props) {
  const desktop: Escritorio | undefined = typeof window !== "undefined" ? (window as unknown as { banterDesktop?: Escritorio }).banterDesktop : undefined;
  const lista = useMemo(
    () => (filtro === "mis" ? locales : filtro === "comunidad" ? comunidad : filtro === "todos" ? [...locales, ...comunidad] : locales.length ? locales : comunidad),
    [locales, comunidad, filtro],
  );
  const [elegido, setElegido] = useState<string | null>(null);
  const destacado = lista.find((c) => c.id === elegido) ?? lista[0] ?? null;

  // Estado real del VANTS Clipper
  const [status, setStatus] = useState<ClipperStatus | null>(null);
  const [prefs, setPrefs] = useState<ClipperPrefs | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const refrescar = useCallback(async () => {
    if (!desktop?.clipperStatus) return;
    try {
      const s = await desktop.clipperStatus();
      setStatus(s);
      if (s.prefs) setPrefs(s.prefs);
    } catch { /* fuera de VANTS PC */ }
  }, [desktop]);
  useEffect(() => {
    void refrescar();
    const t = window.setInterval(() => void refrescar(), 10_000);
    const off = desktop?.onClipperEvento?.((ev: { tipo: string; nombre?: string; orden?: string; error?: string }) => {
      if (ev.tipo === "clip_guardado") onToast(`Clip guardado: ${ev.nombre || "Instant Replay"}`);
      if (ev.tipo === "orden_fallida") onToast(`El Clipper no pudo ejecutar «${ev.orden}» (${ev.error || "error"}).`);
      void refrescar();
    });
    return () => { clearInterval(t); off?.(); };
  }, [refrescar, desktop, onToast]);

  const replay = status?.puente?.instantReplay;
  const hotkey = replay?.hotkey || "F8";
  const autoActivo = Boolean(status?.running && replay?.activo);

  const alternarCaptura = async () => {
    if (!desktop?.clipperLaunch) return onToast("La captura automática funciona dentro de VANTS PC.");
    setOcupado(true);
    try {
      if (autoActivo) {
        await desktop.clipperStop?.();
        onToast("Captura automática detenida.");
      } else {
        const r = await desktop.clipperLaunch("instant-replay");
        onToast(r.ok ? `Captura automática activa: pulsa ${hotkey} dentro del juego.` : `No se pudo iniciar VANTS Clipper (${r.error || "error"}).`);
      }
    } finally { setOcupado(false); void refrescar(); }
  };
  const instalar = async () => {
    if (!desktop?.clipperInstall) return;
    setOcupado(true);
    onToast("Descargando e instalando VANTS Clipper…");
    try {
      const r = await desktop.clipperInstall();
      onToast(r.ok ? `VANTS Clipper ${r.version || ""} instalado.` : r.store ? "En la versión de Microsoft Store el Clipper viene incluido." : `Error instalando VANTS Clipper (${r.error || "reintenta"}).`);
    } finally { setOcupado(false); void refrescar(); }
  };
  const cambiarPref = async (c: Partial<ClipperPrefs>) => {
    if (desktop?.clipperPrefs) setPrefs(await desktop.clipperPrefs(c));
  };
  const crearMontaje = async () => {
    if (!desktop?.clipperLaunch) return onToast("Los montajes se crean con VANTS Clipper dentro de VANTS PC.");
    const r = await desktop.clipperLaunch("open");
    onToast(r.ok ? "VANTS Clipper abierto: tus montajes aparecerán aquí en «Montaje»." : `No se pudo abrir VANTS Clipper (${r.error || "error"}).`);
  };
  const compartir = (c: ClipEstudio) => {
    if (c.source === "local" && c.path) {
      if (!desktop?.nubeSubir) return onToast("Subir clips funciona dentro de VANTS PC.");
      const e = nube[c.path];
      if (e?.youtube) return openInApp(e.youtube);
      onSubir(c.path, false);
      return;
    }
    c.onPlay();
  };

  // Almacenamiento real: lo que ocupan los clips de este PC, separado por origen.
  const usoClipper = locales.filter((c) => c.badge === "CLIPPER").reduce((s, c) => s + (tamanos[c.path || ""] || 0), 0);
  const usoTotal = locales.reduce((s, c) => s + (tamanos[c.path || ""] || 0), 0);

  // Voz y dispositivos de audio reales del equipo
  const [entradas, setEntradas] = useState<MediaDeviceInfo[]>([]);
  const [salidas, setSalidas] = useState<MediaDeviceInfo[]>([]);
  const [mic, setMic] = useState(() => localStorage.getItem("vants.clips.mic") || "");
  const [salida, setSalida] = useState(() => localStorage.getItem("vants.clips.salida") || "");
  const [sens, setSens] = useState(() => Number(localStorage.getItem("vants.clips.sens")) || 70);
  const medidor = useMedidorMic(mic, sens);
  const cargarDispositivos = useCallback(async () => {
    try {
      const d = await navigator.mediaDevices.enumerateDevices();
      setEntradas(d.filter((x) => x.kind === "audioinput"));
      setSalidas(d.filter((x) => x.kind === "audiooutput"));
    } catch { /* sin acceso a dispositivos */ }
  }, []);
  useEffect(() => {
    void cargarDispositivos();
    navigator.mediaDevices?.addEventListener?.("devicechange", cargarDispositivos);
    return () => navigator.mediaDevices?.removeEventListener?.("devicechange", cargarDispositivos);
  }, [cargarDispositivos]);
  useEffect(() => { if (medidor.activo) void cargarDispositivos(); }, [medidor.activo, cargarDispositivos]);
  useEffect(() => { localStorage.setItem("vants.clips.mic", mic); }, [mic]);
  useEffect(() => { localStorage.setItem("vants.clips.salida", salida); }, [salida]);
  useEffect(() => { localStorage.setItem("vants.clips.sens", String(sens)); }, [sens]);

  const probarSalida = async () => {
    try {
      const ctx = new AudioContext();
      const dest = ctx.createMediaStreamDestination();
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.value = 660;
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
      osc.connect(g).connect(dest);
      const audio = new Audio();
      audio.srcObject = dest.stream;
      const conSink = audio as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> };
      if (salida && conSink.setSinkId) await conSink.setSinkId(salida);
      await audio.play();
      osc.start();
      osc.stop(ctx.currentTime + 0.65);
      window.setTimeout(() => { audio.pause(); void ctx.close(); }, 900);
    } catch {
      onToast("No se pudo reproducir el sonido de prueba en ese dispositivo.");
    }
  };

  // En la web no hay Clipper: la voz se prueba con el reconocimiento del navegador.
  const enPc = Boolean(desktop?.clipperPrefs);
  const [vozWeb, setVozWeb] = useState(() => localStorage.getItem("vants.clips.vozWeb") === "1");
  const [ultimoClip, setUltimoClip] = useState<string | null>(null);
  useEffect(() => { localStorage.setItem("vants.clips.vozWeb", vozWeb ? "1" : "0"); }, [vozWeb]);
  const vozNav = useVozWeb(!enPc && vozWeb, (texto) => {
    const hora = new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    setUltimoClip(`«${texto}» · ${hora}`);
    onToast(`Te he oído: «${texto}». En VANTS PC esto guarda tu jugada.`);
  }, (msg) => { setVozWeb(false); onToast(msg); });
  const voz = enPc ? Boolean(prefs?.vozActiva) : vozWeb;
  const ponerVoz = (on: boolean) => (enPc ? void cambiarPref({ vozActiva: on }) : setVozWeb(on));
  const nombreDisp = (d: MediaDeviceInfo, i: number, tipo: string) => d.label || (d.deviceId === "default" ? "Predeterminado de Windows" : `${tipo} ${i + 1}`);
  const segmentos = 24;
  const encendidos = Math.round(medidor.nivel * segmentos);

  return (
    <div className="ce" data-testid="clips-estudio">
      <div className="ce-cabecera">
        <h1>CLIP DESTACADO{destacado ? ` - ${destacado.title.toUpperCase()}` : ""}</h1>
        {destacado && <span className="ce-etiqueta">{destacado.badge} • {destacado.game || "Clip"} • {destacado.when}</span>}
      </div>

      <div className="ce-arriba">
        <section className="ce-destacado">
          {destacado ? (
            <>
              <Reproductor clip={destacado} />
              <div className="ce-pie">
                <span className="ce-meta">
                  {destacado.badge === "CLIPPER" ? "TIPO" : "JUEGO"}: <b>{(destacado.game || "—").toUpperCase()}</b> • ORIGEN: <b>{destacado.source === "local" ? destacado.badge : "COMUNIDAD"}</b> •{" "}
                  <b>{destacado.source === "local" && destacado.path && tamanos[destacado.path] ? gb(tamanos[destacado.path]) : destacado.author}</b>
                </span>
                <div className="ce-pie-botones">
                  <button type="button" className="ce-btn gris" onClick={() => compartir(destacado)}><IcoCompartir /> COMPARTIR</button>
                  <button type="button" className="ce-btn rojo" onClick={() => void crearMontaje()}><IcoMontaje /> CREAR MONTAJE</button>
                </div>
              </div>
            </>
          ) : (
            <div className="ce-vacio">
              <strong>Aún no tienes clips</strong>
              <span>Activa la captura automática y pulsa {hotkey} en tu próxima jugada: el clip aparecerá aquí.</span>
            </div>
          )}
        </section>

        <aside className="ce-recientes">
          <div className="ce-recientes-cab">
            <h2>CLIPS RECIENTES</h2>
            <span>{lista === comunidad || !locales.length ? `${lista.length} de la comunidad` : `${locales.length} en este PC`}</span>
          </div>
          <div className="ce-recientes-lista">
            {lista.slice(0, 12).map((c) => {
              const activo = destacado?.id === c.id;
              const fav = favs.includes(c.id);
              return (
                <article key={c.id} className={`ce-rec ${activo ? "activo" : ""}`} onClick={() => setElegido(c.id)}>
                  <div className="ce-rec-thumb">
                    {c.thumb ? <img src={c.thumb} alt="" loading="lazy" /> : <div className="ce-rec-thumb-vacio" />}
                    <span className="ce-rec-badge">{c.badge}</span>
                  </div>
                  <div className="ce-rec-info">
                    <strong title={c.title}>{c.title.toUpperCase()}</strong>
                    <span className="ce-rec-juego">{(c.game || "Clip").toUpperCase()}</span>
                    <span className="ce-rec-sub">{c.when}{c.source === "local" && c.path && tamanos[c.path] ? ` · ${gb(tamanos[c.path])}` : ` · ${c.author}`}</span>
                  </div>
                  {activo && (
                    <div className="ce-rec-acciones" onClick={(e) => e.stopPropagation()}>
                      <button type="button" aria-label="Compartir" title={c.source === "local" ? "Subir a clips.vants.cc" : "Abrir"} onClick={() => compartir(c)}><IcoCompartir /></button>
                      {c.source === "local" && c.path && (
                        <button type="button" aria-label="Abrir carpeta" title="Abrir en su carpeta" onClick={() => void desktop?.revealClipFolder?.(c.path!)}><IcoDescargar /></button>
                      )}
                      <button type="button" aria-label="Favorito" title="Favorito" className={fav ? "on" : ""} onClick={() => onFav(c.id)}><IcoCorazon lleno={fav} /></button>
                    </div>
                  )}
                </article>
              );
            })}
            {lista.length === 0 && <div className="ce-rec-vacio">Tus clips aparecerán aquí.</div>}
          </div>
        </aside>
      </div>

      <div className="ce-abajo">
        <section className="ce-card">
          <h2>CAPTURA Y ALMACENAMIENTO</h2>
          <div className="ce-captura">
            {desktop?.clipperStatus && status && !status.installed ? (
              <div className="ce-caja">
                <div>
                  <strong>VANTS CLIPPER</strong>
                  <span>Sin instalar</span>
                </div>
                <button type="button" className="ce-btn rojo peq" disabled={ocupado} onClick={() => void instalar()}>{ocupado ? "Instalando…" : "Instalar"}</button>
              </div>
            ) : (
              <button type="button" className="ce-caja ce-caja-toggle" disabled={ocupado} onClick={() => void alternarCaptura()} aria-pressed={autoActivo}>
                <span className={`ce-toggle ${autoActivo ? "on" : ""}`} />
                <div>
                  <strong>CAPTURA AUTOMÁTICA <em className={autoActivo ? "on" : ""}>{autoActivo ? "ON" : "OFF"}</em></strong>
                  <span>TECLA {hotkey}</span>
                </div>
              </button>
            )}
            <div className="ce-datos">
              <div className="ce-dato">
                <strong>DURACIÓN DEL REPLAY</strong>
                <span>{replay?.duracionSeg ? `Últimos ${replay.duracionSeg} s` : autoActivo ? "—" : "Se ve al activar la captura"}</span>
              </div>
              <div className="ce-almacen">
                <div><strong>ESPACIO USADO</strong><span>{gb(usoTotal)} · {locales.length} clips</span></div>
                <div className="ce-almacen-barra" title={`VANTS Clipper ${gb(usoClipper)} · otros ${gb(usoTotal - usoClipper)}`}>
                  <i style={{ width: `${usoTotal ? (usoClipper / usoTotal) * 100 : 0}%` }} className="clipper" />
                  <i style={{ width: `${usoTotal ? ((usoTotal - usoClipper) / usoTotal) * 100 : 0}%` }} className="otros" />
                </div>
                <small><b className="clipper" /> Clipper {gb(usoClipper)} <b className="otros" /> Otras grabaciones {gb(usoTotal - usoClipper)}</small>
              </div>
            </div>
          </div>
          {prefs && (
            <div className="ce-prefs">
              <label><input type="checkbox" checked={prefs.autoIniciar} onChange={(e) => void cambiarPref({ autoIniciar: e.target.checked })} /> Abrir con VANTS PC</label>
              <label><input type="checkbox" checked={prefs.notificarClips} onChange={(e) => void cambiarPref({ notificarClips: e.target.checked })} /> Avisarme al guardar</label>
              <label><input type="checkbox" checked={prefs.detenerAlSalir} onChange={(e) => void cambiarPref({ detenerAlSalir: e.target.checked })} /> Cerrar al salir</label>
              <button type="button" className="ce-enlace" onClick={() => openInApp("https://vants.cc/perfil/ajustes")}>Conectar YouTube →</button>
            </div>
          )}
        </section>

        <section className="ce-card ce-voz">
          <div className="ce-voz-cab">
            <h2>CONFIGURACIÓN DE VOZ</h2>
            <span className="ce-onda"><IcoOnda /></span>
          </div>
          <div className="ce-voz-grid">
            <div>
              <div className="ce-voz-titulo">
                <strong>VOZ «SACA CLIP»</strong>
                <button
                  type="button"
                  className={`ce-toggle ${voz ? "on" : ""}`}
                  aria-pressed={voz}
                  aria-label="Comando de voz"
                  data-testid="voz-saca-clip"
                  onClick={() => ponerVoz(!voz)}
                />
              </div>
              <select value={mic} onChange={(e) => { medidor.detener(); setMic(e.target.value); }} aria-label="Micrófono">
                {entradas.length === 0 && <option value="">Micrófono predeterminado</option>}
                {entradas.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{nombreDisp(d, i, "Micrófono")}</option>)}
              </select>
            </div>
            <div>
              <div className="ce-voz-titulo"><strong>DISPOSITIVO DE SALIDA</strong></div>
              <select value={salida} onChange={(e) => setSalida(e.target.value)} aria-label="Salida de audio">
                {salidas.length === 0 && <option value="">Salida predeterminada</option>}
                {salidas.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{nombreDisp(d, i, "Salida")}</option>)}
              </select>
            </div>
            <div>
              <div className="ce-voz-titulo"><strong>SENSIBILIDAD</strong></div>
              <input type="range" min={10} max={100} value={sens} onChange={(e) => setSens(Number(e.target.value))} className="ce-rango" style={{ ["--p" as string]: `${((sens - 10) / 90) * 100}%` }} aria-label="Sensibilidad del micrófono" />
            </div>
            <div>
              <div className="ce-voz-titulo"><strong className="ce-act"><IcoMic /> ACTIVIDAD DEL MICRO</strong></div>
              <div className="ce-medidor" aria-label="Nivel del micrófono">
                {Array.from({ length: segmentos }, (_, i) => (
                  <i key={i} className={i < encendidos ? (i < segmentos * 0.6 ? "v" : i < segmentos * 0.85 ? "a" : "r") : ""} />
                ))}
              </div>
            </div>
          </div>
          <div className="ce-modo">
            <div>
              <strong>MODO DE ACTIVACIÓN</strong>
              <label><input type="radio" name="ce-modo" checked={!voz} onChange={() => ponerVoz(false)} /> Solo tecla <kbd>{hotkey}</kbd></label>
              <label><input type="radio" name="ce-modo" checked={voz} onChange={() => ponerVoz(true)} /> Tecla <kbd>{hotkey}</kbd> o voz «saca clip»</label>
            </div>
            <div className="ce-modo-botones">
              <button type="button" className="ce-btn gris peq" onClick={() => (medidor.activo ? medidor.detener() : void medidor.probar())}>
                <IcoMic /> {medidor.activo ? "PARAR" : "PROBAR MICRO"}
              </button>
              <button type="button" className="ce-btn gris peq" data-testid="probar-salida" onClick={() => void probarSalida()}>PROBAR SALIDA</button>
            </div>
          </div>
          {medidor.error && <p className="ce-aviso">{medidor.error}</p>}
          {!enPc && voz && (
            <p className="ce-nota" data-testid="voz-estado">
              {vozNav.escuchando ? "Escuchando… di «saca clip»." : "Activando el micrófono…"}
              {vozNav.oido && <> Último que oí: «{vozNav.oido}».</>}
              {ultimoClip && <> <b>Clip pedido:</b> {ultimoClip}</>}
            </p>
          )}
          <p className="ce-nota">{enPc
            ? "El comando «saca clip» escucha con el micrófono predeterminado de Windows y solo dentro del juego."
            : "En la web, «saca clip» usa el reconocimiento de voz del navegador (Chrome o Edge) mientras esta página está abierta. Para guardar la jugada usa VANTS PC."}</p>
        </section>
      </div>
    </div>
  );
}
