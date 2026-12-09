import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { ANDROID_APK, esAndroid } from "@/lib/androidApp";

/**
 * VANTS PC (/clipper) — Centro unificado de descargas oficiales:
 *   - VANTS PC + Clipper (Windows): un solo instalador con Clipper incluido, SHA-256 y WinGet.
 *   - VANTS Android: app nativa para teléfonos y tablets Android (APK firmada).
 */

const RELEASES = "https://github.com/feispla/Vants-Releases/releases";
/** Respaldo si la API no responde: alias estable del último instalador de VANTS PC (con Clipper). */
const PC_RESPALDO = RELEASES + "/latest/download/VANTS-Install.exe";
const WINGET_PC = "winget install VANTSGAMES.Banter";

type Release = {
  version: string;
  tag: string;
  fecha: string | null;
  archivo: string;
  url: string;
  bytes: number | null;
  sha256_url: string | null;
  notas_url: string;
};
type Descargas = { pc: Release | null; android: Release | null };

const mb = (b: number | null) => (b ? Math.round(b / 1_048_576) + " MB" : null);
const fecha = (s: string | null) => (s ? new Date(s).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" }) : null);

/** Icono SVG inline (sin emoji): cada función del Clipper. */
function Ico({ d }: { d: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const IcoWin = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M3 5.5l7.5-1v7H3zM11.5 4.4L21 3v8.5h-9.5zM3 12.5h7.5v7L3 18.5zM11.5 12.5H21V21l-9.5-1.4z" />
  </svg>
);

const IcoAndroid = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M17.6 9.48l1.84-3.18a.38.38 0 00-.66-.38l-1.86 3.22a11.4 11.4 0 00-9.84 0L5.22 5.92a.38.38 0 00-.66.38l1.84 3.18A10.8 10.8 0 001 18h22a10.8 10.8 0 00-5.4-8.52zM7 15.25a1.25 1.25 0 110-2.5 1.25 1.25 0 010 2.5zm10 0a1.25 1.25 0 110-2.5 1.25 1.25 0 010 2.5z" />
  </svg>
);

function Copiar({ texto }: { texto: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className="comando"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto);
          setOk(true);
          setTimeout(() => setOk(false), 1600);
        } catch {
          /* sin portapapeles */
        }
      }}
      aria-label={"Copiar comando: " + texto}
    >
      <code>{texto}</code>
      <span className="small">{ok ? "Copiado" : "Copiar"}</span>
    </button>
  );
}

function Version({ r, cargando }: { r: Release | null | undefined; cargando: boolean }) {
  if (cargando) return <span className="tag">Comprobando versión…</span>;
  if (!r) return null;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <span className="tag tag-ok">v{r.version}</span>
      {fecha(r.fecha) && <span className="small muted">{fecha(r.fecha)}</span>}
      {mb(r.bytes) && <span className="small muted">· {mb(r.bytes)}</span>}
    </span>
  );
}

function Verificacion({ r }: { r: Release | null | undefined }) {
  if (!r) return null;
  return (
    <span className="flex flex-wrap gap-3 small">
      {r.sha256_url && <a href={r.sha256_url} target="_blank" rel="noopener noreferrer" className="link-arrow">SHA-256 →</a>}
      <a href={r.notas_url} target="_blank" rel="noopener noreferrer" className="link-arrow">Notas de la versión →</a>
    </span>
  );
}

const FUNCIONES: { t: string; s: string; d: string }[] = [
  { t: "Instant Replay en GPU", s: "Pulsa F8 y guarda los últimos segundos sin perder ni un FPS: la captura corre en la tarjeta gráfica.", d: "M4 4h16v12H4zM8 20h8M12 16v4M9 9l2 2 4-4" },
  { t: "Auto-clipping", s: "El Clipper detecta tus mejores momentos con Medal y guarda el clip solo mientras juegas.", d: "M13 2L4 14h6l-1 8 9-12h-6z" },
  { t: "Montajes 9:16", s: "Convierte tu jugada en vertical para TikTok, Shorts y Reels sin abrir un editor.", d: "M7 3h10v18H7zM10 21h4" },
  { t: "Guardar desde el Launcher", s: "Un botón en VANTS PC guarda el Instant Replay y te avisa con una notificación de Windows.", d: "M12 3v12M7 10l5 5 5-5M5 21h14" },
  { t: "Subida directa a YouTube", s: "Publica el clip en tu canal sin salir del escritorio: título, miniatura y subida en un paso.", d: "M3 8a3 3 0 013-3h12a3 3 0 013 3v8a3 3 0 01-3 3H6a3 3 0 01-3-3zM10 9l5 3-5 3z" },
  { t: "Atajos globales", s: "F8 para capturar, atajos para pausar y guardar: funciona aunque el juego tenga el foco.", d: "M6 3v4M18 3v4M4 9h16M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1zM9 13l2 2 4-4" },
];

const PASOS: { t: string; s: string }[] = [
  { t: "Instala VANTS PC", s: "Un solo instalador con el Clipper incluido: nada que configurar aparte." },
  { t: "Juega y captura", s: "F8 guarda el Instant Replay, o deja que el auto-clipping lo haga por ti." },
  { t: "Publica tu clip", s: "Montaje vertical 9:16 y subida directa a YouTube o TikTok en segundos." },
];

const ANDROID_FUNCIONES: [string, string][] = [
  ["Hecha para tu móvil", "App nativa en Kotlin + Jetpack Compose con tema VANTS, rápida y ligera."],
  ["Consola de agentes IA", "Órdenes a los agentes de VANTS con seguimiento en tiempo real desde el teléfono."],
  ["Torneos y ranking", "Sigue eventos y la clasificación pública de la comunidad."],
  ["Protegida con huella", "Confirma decisiones sensibles con huella, rostro o el bloqueo del dispositivo."],
];

export default function Clipper() {
  const q = useApi<Descargas>("/int/descargas");
  const pc = q.data?.pc || null;
  const androidRel = q.data?.android || null;
  const android = esAndroid();
  const version = pc ? ` v${pc.version}` : "";

  useEffect(() => {
    if (window.location.hash.endsWith("#android")) {
      document.getElementById("android")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [q.isSuccess]);

  return (
    <>
      {/* Hero */}
      <section className="a5-hero" data-testid="clipper-hero">
        <div className="wrap grid justify-items-center text-center gap-6 py-16 md:py-24">
          <span className="a5-ceja reveal anim-1">VANTS PC · Clipper y Android</span>
          <h1 className="a5-titular reveal anim-2">
            Tu mejor jugada,
            <span className="roja">en un clip</span>
          </h1>
          <p className="lead reveal anim-3" style={{ maxWidth: "60ch" }}>
            Captura tus mejores momentos sin salir del juego: Instant Replay en GPU, auto-clipping y subida directa a YouTube y TikTok en VANTS PC, más la app nativa para Android.
          </p>
          <div className="a5-ctas reveal anim-4">
            <a href={pc?.url || PC_RESPALDO} className="btn btn-rojo" data-testid="clipper-descargar">Descargar VANTS PC{version}</a>
            <a href="#android" className="btn">VANTS Android (APK)</a>
            <a href="#como" className="btn">Cómo funciona</a>
          </div>
        </div>
      </section>

      {/* Cómo funciona */}
      <section id="como" className="wrap py-14 md:py-20 scroll-mt-24" data-testid="clipper-como">
        <div className="grid justify-items-center gap-3 mb-8">
          <span className="a5-ceja">Así de simple</span>
          <h2 className="a5-titulo-seccion">Captura en <span className="roja">3 pasos</span></h2>
        </div>
        <div className="a5-pasos">
          {PASOS.map((p, i) => (
            <div key={p.t} className="a5-paso reveal">
              <span className="a5-paso-num" aria-hidden>{i + 1}</span>
              <span className="a5-paso-ico">
                <Ico d={["M6 4h12v13H6zM9 20h6M12 17v3", "M13 2L4 14h6l-1 8 9-12h-6z", "M12 19V5M5 12l7-7 7 7"][i] || ""} />
              </span>
              <div className="d-3">{p.t}</div>
              <p className="small muted">{p.s}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Funciones */}
      <section className="wrap py-10 md:py-14" data-testid="clipper-funciones">
        <div className="grid justify-items-center gap-3 mb-8">
          <span className="a5-ceja">Lo que hace</span>
          <h2 className="a5-titulo-seccion">Todo lo que necesita <span className="roja">tu canal</span></h2>
        </div>
        <div className="a5-dash-cards">
          {FUNCIONES.map((f) => (
            <div key={f.t} className="a5-card" style={{ minHeight: 150 }}>
              <span className="a5-card-ico"><Ico d={f.d} /></span>
              <span className="a5-card-t">{f.t}</span>
              <span className="a5-card-s">{f.s}</span>
            </div>
          ))}
        </div>
      </section>

      {/* VANTS PC + Clipper (Windows) */}
      <section id="pc" className="wrap py-10 md:py-14 scroll-mt-24" data-testid="clipper-descarga">
        <div className="suite">
          <div className="relative grid gap-6 md:grid-cols-[1.3fr_1fr] items-start">
            <div className="grid gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="app-icono">{IcoWin}</span>
                <span className="tag tag-rojo">Windows 10/11</span>
                <Version r={pc} cargando={q.isLoading} />
              </div>
              <h2 className="d-2">El Clipper viene <span style={{ color: "var(--rojo)" }}>dentro de VANTS PC</span></h2>
              <p className="muted" style={{ maxWidth: "58ch" }}>
                Un solo instalador: el cliente de escritorio de VANTS con el Clipper ya integrado y VANTS Shield. Se actualiza automáticamente desde las releases oficiales con verificación SHA-256.
              </p>
              <Verificacion r={pc} />
            </div>
            <div className="grid gap-3">
              <a href={pc?.url || PC_RESPALDO} className="btn btn-rojo w-full justify-center" data-testid="clipper-descargar-2">Descargar VANTS PC{version}</a>
              <Copiar texto={WINGET_PC} />
            </div>
          </div>
        </div>
      </section>

      {/* VANTS Android (APK) */}
      <section id="android" className="wrap py-6 md:py-10 scroll-mt-24" data-testid="apps-android">
        <div className="suite">
          <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr] items-start">
            <div className="grid gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="app-icono">{IcoAndroid}</span>
                <span className="tag tag-ok">Solo Android</span>
                <Version r={androidRel} cargando={q.isLoading} />
              </div>
              <h2 className="d-2">VANTS <span style={{ color: "var(--rojo)" }}>Android</span></h2>
              <p className="muted" style={{ maxWidth: "58ch" }}>
                La app oficial de VANTS para teléfonos y tablets Android (8.0 o superior). Descarga la APK firmada e instálala en tu dispositivo.
              </p>
              <div className="flex flex-wrap gap-2">
                <a href={androidRel?.url || ANDROID_APK} className="btn btn-rojo" data-testid="descargar-android">
                  Descargar APK{androidRel ? ` v${androidRel.version}` : ""}
                </a>
              </div>
              {!android && <p className="small muted">Abre esta página desde tu móvil Android para descargarla directamente.</p>}
              <Verificacion r={androidRel} />
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {ANDROID_FUNCIONES.map(([t, x]) => (
                <li key={t} className="juntos">
                  <strong className="small">{t}</strong>
                  <span className="small muted">{x}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* CTA final */}
      <section className="wrap py-14 md:py-20" data-testid="clipper-final">
        <div className="grid justify-items-center gap-5 text-center">
          <span className="a5-ceja">Únete al circuito</span>
          <h2 className="a5-titulo-seccion">Graba. Publica. <span className="roja">Gana.</span></h2>
          <p className="muted" style={{ maxWidth: "62ch" }}>Crea tu cuenta gratis, compite en torneos y deja que el Clipper cuente la historia de cada victoria.</p>
          <div className="a5-ctas mt-2">
            <Link href="/registro" className="btn btn-rojo">Crear cuenta gratis</Link>
            <Link href="/clips" className="btn">Mis clips</Link>
          </div>
        </div>
      </section>
    </>
  );
}
