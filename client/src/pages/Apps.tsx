import { useState, type ReactNode } from "react";
import { PageHead } from "@/components/ui-vants";
import { usePWAInstall } from "@/lib/usePWAInstall";
import { useApi } from "@/lib/useApi";

/**
 * Descargas oficiales: la suite VANTS PC + Clipper (funcionan juntos), cada app por separado
 * y VANTS Android. Versiones, fechas y tamaños reales vía GET /int/descargas (GitHub Releases).
 */
const RELEASES = "https://github.com/feispla/Vants-Releases/releases";
/** App nativa Android (Kotlin + Compose), repo oficial feispla/App-Android. */
export const ANDROID_REPO = "https://github.com/feispla/App-Android";
export const ANDROID_APK = ANDROID_REPO + "/releases/latest/download/VANTS-Android-release.apk";
export const SUITE_PS1 = "irm https://raw.githubusercontent.com/feispla/Vants-Releases/main/install.ps1 | iex";

type Release = { version: string; tag: string; fecha: string | null; archivo: string; url: string; bytes: number | null; sha256_url: string | null; notas_url: string };
type Descargas = { pc: Release | null; clipper: Release | null; android: Release | null };

export const APPS_VANTS = [
  {
    id: "pc" as const,
    nombre: "VANTS PC",
    plataforma: "Windows 10/11 · .exe",
    desc: "Cliente nativo: lanzador de juegos en 1 clic, detector de clips, VANTS Shield pre-torneo, directos, ranking y membresías. Se actualiza solo.",
    // Respaldo si la API no responde: alias estable del último instalador de VANTS PC.
    respaldo: RELEASES + "/latest/download/VANTS-Install.exe",
    winget: "winget install VANTSGAMES.Banter",
  },
  {
    id: "clipper" as const,
    nombre: "VANTS Clipper",
    plataforma: "Windows 10/11 · .exe",
    desc: "Instant Replay con F8 en GPU, auto-clipping con Medal, editor de montajes con beat-sync y exportación 9:16 lista para Shorts y TikTok.",
    respaldo: RELEASES + "?q=clipper-v&expanded=true",
    winget: "winget install VANTSGAMES.VANTSClipper",
  },
];

const mb = (b: number | null) => (b ? Math.round(b / 1_048_576) + " MB" : null);
const fecha = (s: string | null) => (s ? new Date(s).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" }) : null);

function Copiar({ texto }: { texto: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className="comando"
      onClick={async () => { try { await navigator.clipboard.writeText(texto); setOk(true); setTimeout(() => setOk(false), 1600); } catch { /* sin portapapeles */ } }}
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

function Tarjeta({ icono, nombre, plataforma, children }: { icono: ReactNode; nombre: string; plataforma: string; children: ReactNode }) {
  return (
    <article className="app-card grid gap-4 content-start">
      <div className="flex items-center gap-3">
        <span className="app-icono" aria-hidden>{icono}</span>
        <div className="min-w-0">
          <h2 className="d-3">{nombre}</h2>
          <div className="small muted">{plataforma}</div>
        </div>
      </div>
      {children}
    </article>
  );
}

const IcoWin = <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M3 5.5l7.5-1v7H3zM11.5 4.4L21 3v8.5h-9.5zM3 12.5h7.5v7L3 18.5zM11.5 12.5H21V21l-9.5-1.4z" /></svg>;
const IcoAndroid = <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M17.6 9.48l1.84-3.18a.38.38 0 00-.66-.38l-1.86 3.22a11.4 11.4 0 00-9.84 0L5.22 5.92a.38.38 0 00-.66.38l1.84 3.18A10.8 10.8 0 001 18h22a10.8 10.8 0 00-5.4-8.52zM7 15.25a1.25 1.25 0 110-2.5 1.25 1.25 0 010 2.5zm10 0a1.25 1.25 0 110-2.5 1.25 1.25 0 010 2.5z" /></svg>;

const JUNTOS = [
  ["Estado en vivo", "VANTS PC ve si el Clipper está grabando, su tecla y su versión, aunque lo abras por separado."],
  ["Guardar clip desde el Launcher", "Un botón en VANTS PC pide al Clipper el Instant Replay, sin salir del juego."],
  ["Tus clips en un solo sitio", "Instant Replay, verticales 9:16 y montajes aparecen en VANTS PC con aviso de Windows."],
  ["Arranque conjunto", "Elige abrir el Clipper con VANTS PC y cerrarlo al salir. Se instala en 1 clic desde el Launcher."],
];

function Suite({ d, cargando }: { d?: Descargas; cargando: boolean }) {
  const pc = d?.pc;
  return (
    <section className="suite" data-testid="apps-suite">
      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr] items-start">
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tag tag-rojo">Recomendado</span>
            <span className="small muted">Windows 10/11</span>
          </div>
          <h2 className="d-2">VANTS PC <span style={{ color: "var(--rojo)" }}>+</span> Clipper</h2>
          <p className="muted" style={{ maxWidth: "58ch" }}>Las dos apps de escritorio trabajan juntas: el Launcher controla al Clipper y reúne tus clips. Instala la suite completa con un comando o empieza por VANTS PC y añade el Clipper en 1 clic.</p>
          <div className="flex flex-wrap gap-2">
            <a href={pc?.url || APPS_VANTS[0].respaldo} className="btn btn-rojo" data-testid="descargar-suite-pc">Descargar VANTS PC{pc ? ` v${pc.version}` : ""}</a>
            <a href={d?.clipper?.url || APPS_VANTS[1].respaldo} className="btn" data-testid="descargar-suite-clipper">+ Clipper{d?.clipper ? ` v${d.clipper.version}` : ""}</a>
          </div>
          <div className="grid gap-2">
            <span className="small muted">Suite completa en PowerShell (verifica SHA-256 de ambos instaladores):</span>
            <Copiar texto={SUITE_PS1} />
          </div>
          {cargando ? <span className="tag">Comprobando versiones…</span> : null}
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {JUNTOS.map(([t, x]) => (
            <li key={t} className="juntos">
              <strong className="small">{t}</strong>
              <span className="small muted">{x}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function Apps() {
  const pwa = usePWAInstall();
  const q = useApi<Descargas>("/int/descargas");
  const [aviso, setAviso] = useState("");
  const instalar = async () => {
    if (pwa.isInstalled) { setAviso("VANTS ya está instalada en este dispositivo."); return; }
    if (pwa.isInstallable) { await pwa.install(); return; }
    setAviso(pwa.isIOS ? "En iPhone: pulsa Compartir y luego «Añadir a pantalla de inicio»." : "Abre vants.cc en Chrome para Android, menú ⋮ → «Instalar aplicación».");
  };
  const d = q.data;
  return (
    <>
      <PageHead eyebrow="Descargas oficiales" title={<>Apps de <span style={{ color: "var(--rojo)" }}>VANTS</span></>} lead="Instaladores oficiales verificados con SHA-256: Windows en feispla/Vants-Releases y Android en feispla/App-Android." />
      <div className="wrap pb-6">
        <Suite d={d} cargando={q.isLoading} />
      </div>
      <div className="wrap grid gap-5 md:grid-cols-3 pb-16" data-testid="apps-lista">
        {APPS_VANTS.map((a) => {
          const r = d?.[a.id];
          return (
            <Tarjeta key={a.id} icono={IcoWin} nombre={a.nombre} plataforma={a.plataforma}>
              <Version r={r} cargando={q.isLoading} />
              <p className="muted small">{a.desc}</p>
              <a href={r?.url || a.respaldo} className="btn btn-rojo" data-testid={"descargar-" + a.id}>Descargar {r ? r.archivo.replace(/-[\d.]+(?=\.exe$)/, "") : ".exe"}</a>
              <Copiar texto={a.winget} />
              <Verificacion r={r} />
            </Tarjeta>
          );
        })}
        <Tarjeta icono={IcoAndroid} nombre="VANTS Android" plataforma="Android 8+ · .apk nativa">
          <Version r={d?.android} cargando={q.isLoading} />
          <p className="muted small">App nativa (Kotlin + Jetpack Compose): consola de agentes IA, cola de aprobación, torneos, ranking y confirmación con huella.</p>
          <a href={d?.android?.url || ANDROID_APK} className="btn btn-rojo" data-testid="descargar-android">Descargar APK</a>
          <div className="flex flex-wrap items-center justify-between gap-2 small">
            <Verificacion r={d?.android} />
            <button type="button" className="link-arrow" style={{ background: "none", border: 0, cursor: "pointer" }} onClick={instalar} data-testid="instalar-android">{pwa.isInstalled ? "Web instalada" : "O instalar la web"}</button>
          </div>
          {aviso && <p className="small" role="status">{aviso}</p>}
        </Tarjeta>
      </div>
    </>
  );
}
