import { Link } from "wouter";
import { useApi } from "@/lib/useApi";

/**
 * VANTS TRACK · página oficial del tracker (/track).
 * Presenta el tracker de 5 juegos (VALORANT, LoL, CS2, TFT y Apex) con una
 * vista demo etiquetada, y lleva al jugador al tracker real (track.vants.cc)
 * y al launcher (VANTS PC, misma release oficial de /int/descargas).
 * El dashboard con datos reales vive en track.vants.cc; aquí no se inventan
 * estadísticas de nadie: la tabla es demo y dice "Vista demo".
 */

const TRACK_URL = "https://track.vants.cc";
const RELEASES = "https://github.com/feispla/Vants-Releases/releases";
/** Respaldo si la API no responde: alias estable del último instalador de VANTS PC. */
const PC_RESPALDO = RELEASES + "/latest/download/VANTS-Install.exe";

type Descargas = { pc: { version: string; url: string } | null };

function Ico({ d }: { d: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** Los 5 juegos que VANTS TRACK sigue, tal como los lista track.vants.cc. */
const JUEGOS_TRACK: { n: string; s: string; d: string }[] = [
  { n: "VALORANT", s: "Rango, ACS, K/D y precisión de tiro", d: "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z" },
  { n: "League of Legends", s: "Rango, KDA y progreso de temporada", d: "M5 3l7 9-7 9h3l5-7 5 7h3l-7-9 7-9h-3l-5 7-5-7z" },
  { n: "Counter-Strike 2", s: "Partidas, victorias y ELO verificado", d: "M3 17l6-6 4 4 8-8M14 7h7v7" },
  { n: "Teamfight Tactics", s: "Rango y posiciones finales por partida", d: "M4 20h16M6 20v-6h4v6M12 20V9h5v11M15 3l1.8 3h-3.6z" },
  { n: "Apex Legends", s: "Rango, kills y partidas registradas", d: "M12 2a7 7 0 017 7c0 5-7 13-7 13S5 14 5 9a7 7 0 017-7zM12 11a2 2 0 100-4 2 2 0 000 4z" },
];

/** KPIs de la vista demo (datos de demostración, etiquetados como tal). */
const DEMO_KPIS: [string, string][] = [
  ["Winrate", "58%"],
  ["K/D", "1.24"],
  ["Precisión cabeza", "27%"],
  ["ACS medio", "248"],
  ["Partidas", "132"],
  ["Victorias", "77"],
];

const INTEGRACIONES: [string, string][] = [
  ["Discord", "Verificación de identidad del jugador"],
  ["Riot Games", "VALORANT, League of Legends y TFT"],
  ["Steam", "Counter-Strike 2"],
  ["Epic Games", "Fortnite"],
  ["EA", "EA SPORTS FC"],
  ["FACEIT", "ELO y partidas de CS2"],
];

export default function Track() {
  const q = useApi<Descargas>("/int/descargas");
  const pc = q.data?.pc || null;
  const version = pc ? ` v${pc.version}` : "";

  return (
    <>
      {/* Hero */}
      <section className="a5-hero" data-testid="track-hero">
        <div className="wrap grid justify-items-center text-center gap-6 py-16 md:py-24">
          <span className="a5-ceja reveal anim-1">VANTS Track</span>
          <h1 className="a5-titular reveal anim-2">
            Un perfil,
            <span className="roja">5 juegos</span>
          </h1>
          <p className="lead reveal anim-3" style={{ maxWidth: "60ch" }}>
            VANTS TRACK sigue tus partidas reales de VALORANT, League of Legends, Counter-Strike 2, TFT y Apex Legends en un solo panel competitivo, verificado con tu Discord.
          </p>
          <div className="a5-ctas reveal anim-4">
            <a href={TRACK_URL} target="_blank" rel="noopener noreferrer" className="btn btn-rojo" data-testid="track-abrir">Abrir VANTS TRACK</a>
            <a href="#launcher" className="btn">Ver el launcher</a>
          </div>
          <p className="a5-entrar reveal anim-5">
            <Link href="/perfil/cuentas">Vincula tus cuentas desde tu perfil de VANTS</Link>
          </p>
        </div>
      </section>

      {/* Juegos seguidos */}
      <section className="wrap py-14 md:py-20" data-testid="track-juegos">
        <div className="grid justify-items-center gap-3 mb-8">
          <span className="a5-ceja">Lo que sigue</span>
          <h2 className="a5-titulo-seccion">5 juegos, <span className="roja">un solo historial</span></h2>
        </div>
        <div className="a5-dash-cards">
          {JUEGOS_TRACK.map((j) => (
            <div key={j.n} className="a5-card" style={{ minHeight: 140 }}>
              <span className="a5-card-ico"><Ico d={j.d} /></span>
              <span className="a5-card-t">{j.n}</span>
              <span className="a5-card-s">{j.s}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Dashboard demo */}
      <section className="wrap py-10 md:py-14" data-testid="track-demo">
        <div className="panel panel-pad">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="eyebrow">Split stats · dashboard</div>
            <span className="tag tag-aviso" data-testid="track-demo-tag">Vista demo · datos de demostración</span>
          </div>
          <div className="grid gap-6 mt-5 md:grid-cols-[280px_1fr] items-start">
            {/* Tarjeta de perfil demo */}
            <div className="panel panel-pad grid gap-3 justify-items-center text-center">
              <span className="inline-grid place-items-center shrink-0 chamfer" style={{ width: 64, height: 64, background: "var(--grafito-3)", fontFamily: "var(--f-display)", fontWeight: 800, fontSize: 26, color: "var(--gris-1)" }} aria-hidden="true">DT</span>
              <div className="d-3">Jugador DEMO</div>
              <div className="flex flex-wrap justify-center gap-1.5">
                <span className="tag tag-rojo">Temporada 4 · Split actual</span>
                <span className="tag">LATAM</span>
              </div>
              <div className="small muted">Horas seguidas: <span className="num">86</span> · Torneos activos: <span className="num">1</span></div>
              <div className="small" style={{ color: "var(--ok)" }}>Juego limpio · VANTS Shield</div>
            </div>
            {/* KPIs */}
            <div className="grid gap-3 sm:grid-cols-3">
              {DEMO_KPIS.map(([l, v]) => (
                <div key={l} className="kpi">
                  <div className="num">{v}</div>
                  <div className="small muted">{l}</div>
                </div>
              ))}
              <p className="small muted sm:col-span-3">Así se ve tu panel cuando conectas tus cuentas: cada partida registrada actualiza winrate, K/D, precisión y ranking en un solo lugar.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Integraciones */}
      <section className="wrap py-10 md:py-14" data-testid="track-integraciones">
        <div className="grid justify-items-center gap-3 mb-8">
          <span className="a5-ceja">Integraciones</span>
          <h2 className="a5-titulo-seccion">Conecta <span className="roja">tus cuentas</span></h2>
        </div>
        <div className="a5-respaldan" style={{ alignItems: "stretch" }}>
          {INTEGRACIONES.map(([n, s]) => (
            <div key={n} className="a5-marca-slot" style={{ display: "grid", gap: 4, justifyItems: "center", textAlign: "center", textTransform: "none", letterSpacing: 0 }}>
              <span style={{ fontFamily: "var(--f-display)", fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", fontSize: "0.95rem", color: "#fff" }}>{n}</span>
              <span className="small muted">{s}</span>
            </div>
          ))}
        </div>
        <div className="flex justify-center mt-6">
          <Link href="/perfil/cuentas" className="btn">Vincular mis cuentas</Link>
        </div>
      </section>

      {/* Launcher */}
      <section id="launcher" className="wrap py-10 md:py-14 scroll-mt-24" data-testid="track-launcher">
        <div className="suite">
          <div className="relative grid gap-6 md:grid-cols-[1.4fr_1fr] items-center">
            <div>
              <div className="eyebrow">Un solo launcher</div>
              <h2 className="d-2 mt-3">El tracker vive en <span style={{ color: "var(--rojo)" }}>VANTS PC</span></h2>
              <p className="muted mt-3" style={{ maxWidth: "58ch" }}>
                El launcher de VANTS TRACK registra tus partidas en segundo plano mientras juegas, con Instant Replay incluido, soporte para Riot, Epic, EA y Steam, y verificación anti-cheat VANTS Shield pre-torneo.
              </p>
            </div>
            <div className="grid gap-3">
              <a href={pc?.url || PC_RESPALDO} className="btn btn-rojo w-full justify-center" data-testid="track-descargar">Descargar VANTS PC{version}</a>
              <Link href="/apps" className="btn w-full justify-center">Versión, SHA-256 y notas en /apps</Link>
            </div>
          </div>
        </div>
      </section>

      {/* Comunidad */}
      <section className="wrap py-10 md:py-14" data-testid="track-comunidad">
        <div className="grid justify-items-center gap-3 mb-8">
          <span className="a5-ceja">Comunidad</span>
          <h2 className="a5-titulo-seccion">Más allá del <span className="roja">tracker</span></h2>
        </div>
        <div className="a5-dash-cards">
          <a href="https://www.youtube.com/@feispla" target="_blank" rel="noopener noreferrer" className="a5-card" style={{ minHeight: 120 }}>
            <span className="a5-card-ico"><Ico d="M10 9l5 3-5 3zM3 8a3 3 0 013-3h12a3 3 0 013 3v8a3 3 0 01-3 3H6a3 3 0 01-3-3z" /></span>
            <span className="a5-card-t">YouTube · VANTS HQ</span>
            <span className="a5-card-s">Directos, torneos y clips del circuito</span>
          </a>
          <Link href="/torneos" className="a5-card" style={{ minHeight: 120 }}>
            <span className="a5-card-ico"><Ico d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0z" /></span>
            <span className="a5-card-t">Torneos LATAM</span>
            <span className="a5-card-s">Bracket en vivo y resultados</span>
          </Link>
          <Link href="/clipper" className="a5-card" style={{ minHeight: 120 }}>
            <span className="a5-card-ico"><Ico d="M4 4h16v12H4zM8 20h8M12 16v4M9 9l2 2 4-4" /></span>
            <span className="a5-card-t">VANTS Clipper</span>
            <span className="a5-card-s">Instant Replay y subida a YouTube/TikTok</span>
          </Link>
          <a href={TRACK_URL} target="_blank" rel="noopener noreferrer" className="a5-card" style={{ minHeight: 120 }}>
            <span className="a5-card-ico"><Ico d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7zM9 12l2 2 4-4" /></span>
            <span className="a5-card-t">Verificación de perfil</span>
            <span className="a5-card-s">Tarjeta verificada con tu Discord en TRACK</span>
          </a>
        </div>
      </section>

      {/* CTA final */}
      <section className="wrap py-14 md:py-20" data-testid="track-final">
        <div className="grid justify-items-center gap-5 text-center">
          <span className="a5-ceja">Únete al circuito</span>
          <h2 className="a5-titulo-seccion">Juega. Registra. <span className="roja">Sube.</span></h2>
          <p className="muted" style={{ maxWidth: "62ch" }}>Crea tu cuenta gratis en VANTS, vincula tus cuentas y deja que TRACK cuente cada partida.</p>
          <div className="a5-ctas mt-2">
            <Link href="/registro" className="btn btn-rojo">Crear cuenta gratis</Link>
            <a href={TRACK_URL} target="_blank" rel="noopener noreferrer" className="btn">Abrir VANTS TRACK</a>
          </div>
        </div>
      </section>
    </>
  );
}
