import { useState, type ReactNode } from "react";
import { PageHead } from "@/components/ui-vants";
import { usePWAInstall } from "@/lib/usePWAInstall";

/** Descargas oficiales: VANTS PC (exe), VANTS Clipper y la app instalable en Android. */
const RELEASES = "https://github.com/feispla/Vants-Releases/releases";
/** App nativa Android (Kotlin + Compose), repo oficial feispla/App-Android. */
export const ANDROID_REPO = "https://github.com/feispla/App-Android";
export const ANDROID_APK = ANDROID_REPO + "/releases/latest/download/VANTS-Android-release.apk";

export const APPS_VANTS = [
  {
    id: "pc",
    nombre: "VANTS PC",
    plataforma: "Windows 10/11 · .exe",
    desc: "Cliente nativo: lanzador de juegos en 1 clic, detector de clips, VANTS Shield pre-torneo, directos, ranking y membresías. Se actualiza solo.",
    descarga: RELEASES + "?q=v&expanded=true",
    winget: "winget install VANTSGAMES.Banter",
  },
  {
    id: "clipper",
    nombre: "VANTS Clipper",
    plataforma: "Windows 10/11 · .exe",
    desc: "Instant Replay con F8, auto-clipping, editor de montajes con beat-sync y exportación 9:16 lista para Shorts y TikTok.",
    descarga: RELEASES + "?q=clipper&expanded=true",
    winget: "winget install VANTSGAMES.VANTSClipper",
  },
] as const;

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

function Tarjeta({ icono, nombre, plataforma, children }: { icono: ReactNode; nombre: string; plataforma: string; children: ReactNode }) {
  return (
    <article className="app-card grid gap-4 content-start">
      <div className="flex items-center gap-3">
        <span className="app-icono" aria-hidden>{icono}</span>
        <div>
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

export default function Apps() {
  const pwa = usePWAInstall();
  const [aviso, setAviso] = useState("");
  const instalar = async () => {
    if (pwa.isInstalled) { setAviso("VANTS ya está instalada en este dispositivo."); return; }
    if (pwa.isInstallable) { await pwa.install(); return; }
    setAviso(pwa.isIOS ? "En iPhone: pulsa Compartir y luego «Añadir a pantalla de inicio»." : "Abre vants.cc en Chrome para Android, menú ⋮ → «Instalar aplicación».");
  };
  return (
    <>
      <PageHead eyebrow="Descargas oficiales" title={<>Apps de <span style={{ color: "var(--rojo)" }}>VANTS</span></>} lead="Lleva VANTS a tu PC y a tu móvil. Instaladores oficiales verificados con SHA-256: Windows en feispla/Vants-Releases y Android en feispla/App-Android." />
      <div className="wrap grid gap-5 md:grid-cols-3 pb-8" data-testid="apps-lista">
        {APPS_VANTS.map((a) => (
          <Tarjeta key={a.id} icono={IcoWin} nombre={a.nombre} plataforma={a.plataforma}>
            <p className="muted small">{a.desc}</p>
            <a href={a.descarga} target="_blank" rel="noopener noreferrer" className="btn btn-rojo" data-testid={"descargar-" + a.id}>Descargar .exe</a>
            <Copiar texto={a.winget} />
          </Tarjeta>
        ))}
        <Tarjeta icono={IcoAndroid} nombre="VANTS Android" plataforma="Android 8+ · .apk nativa">
          <p className="muted small">App nativa (Kotlin + Jetpack Compose): consola de agentes IA, cola de aprobación, torneos, ranking y confirmación con huella. APK firmada con su SHA-256 publicado.</p>
          <a href={ANDROID_APK} className="btn btn-rojo" data-testid="descargar-android">Descargar APK</a>
          <div className="flex flex-wrap items-center justify-between gap-2 small">
            <a href={ANDROID_REPO + "/releases/latest"} target="_blank" rel="noopener noreferrer" className="link-arrow">Notas y SHA-256 →</a>
            <button type="button" className="link-arrow" style={{ background: "none", border: 0, cursor: "pointer" }} onClick={instalar} data-testid="instalar-android">{pwa.isInstalled ? "Web instalada" : "O instalar la web"}</button>
          </div>
          {aviso && <p className="small" role="status">{aviso}</p>}
        </Tarjeta>
      </div>
      <div className="wrap pb-16">
        <div className="panel panel-pad grid gap-3 md:grid-cols-[1fr_auto] items-center">
          <div>
            <div className="eyebrow mb-2">Instalación rápida</div>
            <p className="muted small">Instala la suite completa (PC + Clipper) desde PowerShell. El script verifica los checksums antes de instalar.</p>
          </div>
          <Copiar texto="irm https://raw.githubusercontent.com/feispla/Vants-Releases/main/install.ps1 | iex" />
        </div>
      </div>
    </>
  );
}
