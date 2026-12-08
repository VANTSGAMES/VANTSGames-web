import { Link } from "wouter";
import { useApi } from "@/lib/useApi";

/**
 * VANTS Clipper · web oficial del clipper (/clipper).
 * El Clipper vive dentro de VANTS PC (un solo instalador): aquí se explica
 * qué hace, cómo se usa y se lleva al jugador a la descarga verificada.
 * La descarga con versión, SHA-256 y notas vive en /apps; esta página solo
 * enlaza a la misma release oficial (feispla/Vants-Releases).
 */

const RELEASES = "https://github.com/feispla/Vants-Releases/releases";
/** Respaldo si la API no responde: alias estable del último instalador de VANTS PC (con Clipper). */
const PC_RESPALDO = RELEASES + "/latest/download/VANTS-Install.exe";

type Descargas = { pc: { version: string; url: string } | null };

/** Icono SVG inline (sin emoji): cada función del Clipper. */
function Ico({ d }: { d: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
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

export default function Clipper() {
  const q = useApi<Descargas>("/int/descargas");
  const pc = q.data?.pc || null;
  const version = pc ? ` v${pc.version}` : "";

  return (
    <>
      {/* Hero */}
      <section className="a5-hero" data-testid="clipper-hero">
        <div className="wrap grid justify-items-center text-center gap-6 py-16 md:py-24">
          <span className="a5-ceja reveal anim-1">VANTS PC · Clipper</span>
          <h1 className="a5-titular reveal anim-2">
            Tu mejor jugada,
            <span className="roja">en un clip</span>
          </h1>
          <p className="lead reveal anim-3" style={{ maxWidth: "60ch" }}>
            Captura tus mejores momentos sin salir del juego: Instant Replay en GPU, auto-clipping y subida directa a YouTube y TikTok. Incluido en VANTS PC.
          </p>
          <div className="a5-ctas reveal anim-4">
            <a href={pc?.url || PC_RESPALDO} className="btn btn-rojo" data-testid="clipper-descargar">Descargar VANTS PC{version}</a>
            <a href="#como" className="btn">Cómo funciona</a>
          </div>
          <p className="a5-entrar reveal anim-5">
            <Link href="/apps">Ver todas las apps de VANTS</Link>
          </p>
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

      {/* Parte de VANTS PC */}
      <section className="wrap py-10 md:py-14" data-testid="clipper-descarga">
        <div className="suite">
          <div className="relative grid gap-6 md:grid-cols-[1.4fr_1fr] items-center">
            <div>
              <div className="eyebrow">Un solo instalador</div>
              <h2 className="d-2 mt-3">El Clipper viene <span style={{ color: "var(--rojo)" }}>dentro de VANTS PC</span></h2>
              <p className="muted mt-3" style={{ maxWidth: "58ch" }}>
                No hay nada que instalar aparte: el Clipper se actualiza junto a VANTS PC desde las releases oficiales, con verificación SHA-256.
              </p>
            </div>
            <div className="grid gap-3">
              <a href={pc?.url || PC_RESPALDO} className="btn btn-rojo w-full justify-center" data-testid="clipper-descargar-2">Descargar VANTS PC{version}</a>
              <Link href="/apps" className="btn w-full justify-center">Versión, SHA-256 y notas en /apps</Link>
            </div>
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
