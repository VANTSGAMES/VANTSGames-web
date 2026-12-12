import { useState } from "react";
import { Link } from "wouter";
import { PageHead } from "@/components/ui-vants";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/useApi";
import { api } from "@/lib/api";

/**
 * /riot — Cómo funciona «Conectar con Riot» (Riot Sign On) en VANTS.
 * Página pública para jugadores y para la revisión de la app de Riot (App ID 907444):
 * recorrido del jugador, aviso de privacidad (opt-in), qué datos se leen y cómo desconectar.
 */

interface EstadoRiot { disponible: boolean; conectado: boolean; riot: string | null; sincronizado: string | null; partidas: number }

const PASOS = [
  { t: "Entra en VANTS", s: "Crea tu cuenta gratis o inicia sesión con Discord, Google o tu correo, en vants.cc o en VANTS PC." },
  { t: "Pulsa «Conectar con Riot»", s: "Está en esta página y en el panel de VALORANT de VANTS PC. Antes de conectar te mostramos el aviso de privacidad." },
  { t: "Inicia sesión con Riot", s: "Se abre la página oficial de Riot (auth.riotgames.com). VANTS nunca ve tu contraseña: Riot solo nos confirma tu cuenta." },
  { t: "Mira tus estadísticas", s: "Importamos tus partidas cada 10 minutos: rango, victorias, K/D, headshot %, daño por ronda, agentes y mapas." },
];

const DATOS_SI = [
  "Tu Riot ID (nombre#tag), tu PUUID y la región de tu cuenta.",
  "Tus partidas de VALORANT y sus estadísticas (VAL-MATCH-V1).",
  "Nombres oficiales de agentes y mapas (VAL-CONTENT-V1).",
];
const DATOS_NO = [
  "Tu contraseña de Riot ni ningún dato de pago.",
  "Partidas de jugadores que no han conectado su cuenta.",
  "Datos de rivales antes de una partida (no hay scouting) ni ayudas dentro del juego.",
  "Calculadoras de MMR o ELO alternativas al sistema oficial de rangos.",
];

const ERRORES: Record<string, string> = {
  riot_no_configurado: "Estamos terminando la aprobación con Riot: la conexión se activará muy pronto.",
  red_no_disponible: "Sin conexión. Inténtalo de nuevo.",
};

export default function Riot() {
  const { status, login } = useAuth();
  const dentro = status === "autenticado";
  const estado = useApi<EstadoRiot>(dentro ? "/int/riot/estado" : null, { auth: true });
  const e = estado.data;
  const [acepto, setAcepto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const conectar = async () => {
    setOcupado(true);
    setAviso(null);
    try {
      const r = await api<{ url: string }>("/int/riot/conectar", { method: "POST", auth: true });
      window.location.href = r.url;
    } catch (err: any) {
      setAviso(ERRORES[err?.code || err?.message] || "No se pudo iniciar la conexión con Riot.");
      setOcupado(false);
    }
  };
  const desconectar = async () => {
    if (!window.confirm("¿Desconectar tu cuenta de Riot? Borraremos tus partidas importadas de VANTS.")) return;
    setOcupado(true);
    try {
      await api("/int/riot/desconectar", { method: "POST", auth: true });
      await estado.refetch();
    } finally {
      setOcupado(false);
    }
  };

  return (
    <>
      <PageHead
        eyebrow="VALORANT · Riot Sign On"
        title={<>Conecta tu cuenta de <span className="roja">Riot</span></>}
        lead="Vincula tu cuenta de Riot con VANTS para ver tus estadísticas reales de VALORANT. Es opcional, gratis y puedes desconectarla cuando quieras."
      />

      {/* Estado y botón */}
      <section className="wrap pb-6" data-testid="riot-conectar">
        <div className="grid gap-4 p-6 rounded-2xl" style={{ background: "var(--grafito-1)", border: "1px solid var(--linea-suave)" }}>
          {!dentro ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="muted m-0">Inicia sesión en VANTS para conectar tu cuenta de Riot.</p>
              <button type="button" className="btn btn-rojo" onClick={() => login({ returnTo: "/riot" })}>Iniciar sesión</button>
            </div>
          ) : e?.conectado ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <strong>{e.riot} está conectado</strong>
                <p className="small muted m-0">
                  {e.partidas ? `${e.partidas} partidas importadas` : "Importando tus partidas…"}
                  {e.sincronizado ? ` · última actualización ${new Date(e.sincronizado).toLocaleString("es")}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href="/perfil" className="btn">Ver mi perfil</Link>
                <button type="button" className="btn" disabled={ocupado} onClick={() => void desconectar()} data-testid="riot-desconectar">Desconectar Riot</button>
              </div>
            </div>
          ) : (
            <>
              <label className="flex items-start gap-3 cursor-pointer">
                <input type="checkbox" checked={acepto} onChange={(x) => setAcepto(x.target.checked)} className="mt-1" data-testid="riot-acepto" />
                <span className="small">
                  Acepto compartir mis datos de VALORANT con VANTS. Entiendo que, al vincular mi cuenta, mis estadísticas (rango, partidas, agentes y mapas) se mostrarán en mi perfil de VANTS y podrán verlas otros jugadores.
                </span>
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" className="btn btn-rojo" disabled={!acepto || ocupado || estado.isLoading} onClick={() => void conectar()} data-testid="riot-boton">
                  {ocupado ? "Abriendo Riot…" : "Conectar con Riot"}
                </button>
                {e && !e.disponible && <span className="small muted">La conexión con Riot se activará en cuanto Riot apruebe la app de VANTS.</span>}
              </div>
              {aviso && <p className="small m-0" role="status" style={{ color: "var(--rojo, #ff4655)" }}>{aviso}</p>}
            </>
          )}
        </div>
      </section>

      {/* Cómo funciona */}
      <section id="como" className="wrap py-10 md:py-14" data-testid="riot-pasos">
        <div className="grid justify-items-center gap-3 mb-8">
          <span className="a5-ceja">Cómo funciona</span>
          <h2 className="a5-titulo-seccion">Conecta Riot en <span className="roja">4 pasos</span></h2>
        </div>
        <div className="a5-pasos" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
          {PASOS.map((p, i) => (
            <div key={p.t} className="a5-paso">
              <span className="a5-paso-num" aria-hidden>{i + 1}</span>
              <div className="d-3">{p.t}</div>
              <p className="small muted">{p.s}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Aviso de privacidad */}
      <section id="privacidad" className="wrap py-10" data-testid="riot-privacidad">
        <div className="p-6 rounded-2xl" style={{ background: "rgba(255,70,85,0.07)", border: "1px solid rgba(255,70,85,0.35)" }}>
          <div className="eyebrow mb-2">Aviso de privacidad</div>
          <h2 className="d-2 mb-3">Tus datos solo se muestran si tú lo eliges</h2>
          <ul className="grid gap-2 small m-0 pl-5" style={{ listStyle: "disc" }}>
            <li>Conectar tu cuenta de Riot es opcional. <strong>Al vincularla, tus estadísticas de VALORANT se hacen visibles en tu perfil de VANTS</strong> y otros jugadores pueden verlas.</li>
            <li>Si no conectas tu cuenta, VANTS no muestra tus partidas en ningún sitio: ni en la web, ni en VANTS PC, ni en Discord.</li>
            <li>Puedes desconectarla cuando quieras desde esta página. Al hacerlo borramos tus partidas importadas.</li>
            <li>Las estadísticas que vienen de Riot son gratis para todos los jugadores; ningún plan de pago las bloquea.</li>
          </ul>
          <p className="small muted mt-4 mb-0">Más detalles en nuestra <Link href="/privacidad" className="link-arrow">política de privacidad</Link>.</p>
        </div>
      </section>

      {/* Qué datos */}
      <section className="wrap py-10 grid gap-6 md:grid-cols-2" data-testid="riot-datos">
        <div className="p-6 rounded-2xl" style={{ background: "var(--grafito-1)", border: "1px solid var(--linea-suave)" }}>
          <h3 className="d-3 mb-3">Qué leemos de Riot</h3>
          <ul className="grid gap-2 small m-0 pl-5" style={{ listStyle: "disc" }}>{DATOS_SI.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
        <div className="p-6 rounded-2xl" style={{ background: "var(--grafito-1)", border: "1px solid var(--linea-suave)" }}>
          <h3 className="d-3 mb-3">Qué nunca hacemos</h3>
          <ul className="grid gap-2 small m-0 pl-5" style={{ listStyle: "disc" }}>{DATOS_NO.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      </section>

      {/* Resumen en inglés para la revisión de Riot */}
      <section id="english" className="wrap py-10" lang="en" data-testid="riot-english">
        <div className="p-6 rounded-2xl" style={{ background: "var(--grafito-1)", border: "1px solid var(--linea-suave)" }}>
          <div className="eyebrow mb-2">In English</div>
          <h2 className="d-2 mb-3">How Riot account linking works on VANTS</h2>
          <ol className="grid gap-2 small m-0 pl-5" style={{ listStyle: "decimal" }}>
            <li>The player signs in to VANTS (web or the VANTS PC desktop app).</li>
            <li>They open this page or their VALORANT panel, read the opt-in notice and press <strong>Connect with Riot</strong>.</li>
            <li>They log in through Riot Sign On (auth.riotgames.com). We call <code>account-v1 /accounts/me</code> and the active shard to store their Riot ID, PUUID and region.</li>
            <li>Every 10 minutes we read only that player&apos;s matches with <code>val-match-v1</code> and agent/map names with <code>val-content-v1</code>, and show personal stats on their own VANTS profile.</li>
            <li>Players can unlink at any time from this page; their imported match data is deleted. Players who never linked have no match data shown anywhere.</li>
          </ol>
          <p className="small muted mt-4 mb-0">No scouting, no MMR/ELO calculators, no real-time in-game advantage, no scraping or unofficial APIs. Riot data is free for every player.</p>
        </div>
      </section>

      <p className="wrap small muted pb-16">
        VANTS isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
      </p>
    </>
  );
}
