import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { useAuth } from "@/lib/auth";
import { useRol } from "@/pages/Vants";
import { PageHead, Empty, Skel } from "@/components/ui-vants";
import { avisoValotracker, type EstadoValotracker } from "@/lib/valotrackerEstado";

/**
 * VANTS Control: consola de IA (Hugging Face) para desarrollar y operar la web.
 * Solo owner. Las acciones con efectos llegan como propuestas y se confirman aquí.
 */
type Msg = { role: "user" | "assistant"; content: string; pasos?: Paso[]; propuestas?: Propuesta[]; modelo?: string };
type Paso = { herramienta: string; ok: boolean };
type Propuesta = { tipo: "issue" | "discord" | "pagerduty" | "notificacion" | "evento" | "email"; datos: any; estado?: "pendiente" | "enviando" | "hecha" | "error"; resultado?: string };
type Estado = { modelo: string; claves: Record<string, boolean>; repos: string[]; herramientas: string[] };
type Servicio = { id: string; nombre: string; url: string; codigo: number; ok: boolean; ms: number };

const SUGERENCIAS = [
  "¿Está todo el ecosistema en línea ahora mismo?",
  "Resume la actividad reciente de VANTSGames-web y si falló algún deploy",
  "¿Qué issues y PR siguen abiertos en VANTS-desktop?",
  "Redacta un issue para añadir modo claro a la web con criterios de aceptación",
  "Dame las métricas de la plataforma y quién está en directo",
  "¿Cómo va el top 10 del ranking FACEIT?",
  "¿Cuándo fue el último despliegue de cada Worker en Cloudflare?",
  "Propón un evento de comunidad de VALORANT para el sábado a las 20:00",
  "Con vidIQ: ¿qué vídeos de VALORANT en español crecen más ahora?",
];

const NOMBRE_HERRAMIENTA: Record<string, string> = {
  estado_servicios: "Salud de servicios",
  actividad_github: "Actividad GitHub",
  issues_abiertos: "Issues abiertos",
  monitores_uptime: "UptimeRobot",
  proponer_issue: "Propuesta de issue",
  proponer_aviso_discord: "Propuesta Discord",
  proponer_alerta_pagerduty: "Propuesta PagerDuty",
  metricas_plataforma: "Métricas D1",
  directos_en_vivo: "Directos Twitch/Kick",
  ranking_faceit: "Ranking FACEIT",
  proximos_eventos: "Eventos",
  faceit_jugador: "FACEIT",
  igdb_buscar_juego: "IGDB",
  resend_correos: "Resend",
  discord_servidores: "Discord",
  huggingface_modelos: "Hugging Face Hub",
  cloudflare_despliegues: "Cloudflare",
  pagerduty_incidentes: "PagerDuty",
  youtube_canal: "YouTube",
  vidiq_canal: "vidIQ canal",
  vidiq_palabras_clave: "vidIQ keywords",
  vidiq_tendencias: "vidIQ tendencias",
  proponer_notificacion: "Propuesta notificación",
  proponer_evento: "Propuesta evento",
  proponer_email: "Propuesta correo",
};

/** Título y texto principal de cada tipo de propuesta. */
function describirPropuesta(p: Propuesta): [string, string] {
  switch (p.tipo) {
    case "issue": return [`Issue en ${p.datos.repo}`, p.datos.titulo];
    case "discord": return ["Aviso en Discord", p.datos.mensaje];
    case "pagerduty": return [`Alerta PagerDuty (${p.datos.severidad})`, p.datos.resumen];
    case "notificacion": return ["Notificación a todos los usuarios", p.datos.titulo + (p.datos.cuerpo ? " — " + p.datos.cuerpo : "")];
    case "evento": return [`Evento · ${new Date(p.datos.empieza.replace(" ", "T") + "Z").toLocaleString("es")}`, p.datos.titulo];
    case "email": return [`Correo a ${p.datos.para}`, p.datos.asunto];
  }
}

function Salud() {
  const [datos, setDatos] = useState<{ servicios: Servicio[]; comprobado: string } | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const comprobar = async () => {
    setCargando(true); setError("");
    try { setDatos(await api("/int/control/salud", { method: "POST", auth: true, body: {} })); }
    catch (e: any) { setError(e?.code || "error"); }
    finally { setCargando(false); }
  };
  useEffect(() => { comprobar(); }, []);
  return (
    <section className="panel panel-pad grid gap-4" data-testid="control-salud">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="eyebrow">Monitor en vivo</div>
          <div className="d-3 mt-1">Ecosistema</div>
        </div>
        <button className="btn btn-sm" onClick={comprobar} disabled={cargando} data-testid="control-salud-refrescar">{cargando ? "Comprobando…" : "Comprobar"}</button>
      </div>
      {error && <p className="small" style={{ color: "#ff5468" }}>No se pudo comprobar ({error}).</p>}
      {!datos && !error ? <Skel h={36} n={4} /> : datos && (
        <ul className="grid gap-1.5">
          {datos.servicios.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-2 small">
              <span className="flex items-center gap-2 min-w-0">
                <span aria-hidden className="estado-punto" data-ok={s.ok} />
                <span className="truncate">{s.nombre}</span>
              </span>
              <span className="num muted">{s.codigo || "—"} · {s.ms} ms</span>
            </li>
          ))}
        </ul>
      )}
      {datos && <p className="small muted">Última comprobación: {new Date(datos.comprobado).toLocaleTimeString("es")}</p>}
    </section>
  );
}

/** Rango de VALORANT: estado de la sincronización con los roles de VantsTracker en Discord. */
function SincroValorant() {
  const q = useApi<EstadoValotracker>("/int/valorant/estado", { refetchMs: 120_000 });
  const a = q.data ? avisoValotracker(q.data) : null;
  const color = a?.nivel === "error" ? "#ff5468" : a?.nivel === "aviso" ? "var(--aviso)" : undefined;
  return (
    <section className="panel panel-pad grid gap-2" data-testid="control-valotracker">
      <div className="flex items-center justify-between gap-2">
        <div className="eyebrow">VALORANT · VantsTracker</div>
        {a && <span className={"tag " + (a.nivel === "ok" ? "tag-ok" : a.nivel === "error" ? "tag-rojo" : "tag-aviso")}>{a.titulo}</span>}
      </div>
      {q.isLoading ? <Skel h={20} n={2} /> : q.error ? <p className="small" style={{ color: "#ff5468" }}>No se pudo leer el estado.</p> : a && (
        <p className="small" style={color ? { color } : undefined} data-testid="control-valotracker-detalle">{a.detalle}</p>
      )}
      {q.data?.ultima && <p className="small muted">Último intento: {new Date(q.data.ultima.at).toLocaleTimeString("es")}</p>}
    </section>
  );
}

const ETIQUETAS: Record<string, string> = {
  repo: "Repositorio", titulo: "Título", cuerpo: "Cuerpo", etiquetas: "Etiquetas", mensaje: "Mensaje", resumen: "Resumen",
  severidad: "Severidad", url: "Enlace", empieza: "Empieza (UTC)", termina: "Termina (UTC)", juego: "Juego",
  descripcion: "Descripción", para: "Destinatario", asunto: "Asunto",
};

/** Un enlace es externo si no es relativo ni de vants.cc. */
export function enlaceExterno(v: unknown): boolean {
  const s = String(v || "");
  if (!s || s.startsWith("/")) return false;
  try { const h = new URL(s).hostname; return !(h === "vants.cc" || h.endsWith(".vants.cc")); } catch { return true; }
}

function TarjetaPropuesta({ p, onConfirmar }: { p: Propuesta; onConfirmar: () => void }) {
  const [titulo] = describirPropuesta(p);
  // Se muestran TODOS los campos que se van a ejecutar: el owner debe ver exactamente lo que confirma.
  const campos = Object.entries(p.datos || {}).filter(([, v]) => v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0));
  const externo = campos.some(([k, v]) => k === "url" && enlaceExterno(v));
  return (
    <div className="propuesta grid gap-2" data-testid={"propuesta-" + p.tipo}>
      <div className="flex items-center justify-between gap-2">
        <span className="tag tag-aviso">Requiere confirmación</span>
        <span className="small muted">{titulo}</span>
      </div>
      <dl className="grid gap-1.5 small">
        {campos.map(([k, v]) => (
          <div key={k} className="grid gap-0.5">
            <dt className="muted" style={{ fontFamily: "var(--f-mono)", fontSize: "0.7rem", textTransform: "uppercase", letterSpacing: "0.08em" }}>{ETIQUETAS[k] || k}</dt>
            <dd className="whitespace-pre-wrap" style={{ margin: 0, maxHeight: 220, overflowY: "auto", overflowWrap: "anywhere", color: k === "url" && enlaceExterno(v) ? "#ff5468" : undefined }}>
              {Array.isArray(v) ? v.join(", ") : String(v)}
            </dd>
          </div>
        ))}
      </dl>
      {externo && <p className="small" style={{ color: "#ff5468" }} role="alert">Atención: el enlace sale de vants.cc. Confirma solo si lo reconoces.</p>}
      <div className="flex items-center gap-2">
        {p.estado === "hecha" ? <span className="tag tag-ok">Hecho{p.resultado ? " · " : ""}{p.resultado && <a href={p.resultado} target="_blank" rel="noopener noreferrer" className="underline">abrir</a>}</span>
          : p.estado === "error" ? <span className="tag tag-rojo">Error: {p.resultado}</span>
          : <button className="btn btn-sm btn-rojo" onClick={onConfirmar} disabled={p.estado === "enviando"}>{p.estado === "enviando" ? "Ejecutando…" : "Confirmar y ejecutar"}</button>}
      </div>
    </div>
  );
}

function Chat({ estado }: { estado?: Estado }) {
  const [mensajes, setMensajes] = useState<Msg[]>([]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const fin = useRef<HTMLDivElement>(null);
  useEffect(() => { fin.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [mensajes, pensando]);

  const enviar = async (contenido: string) => {
    const t = contenido.trim();
    if (!t || pensando) return;
    const nuevos: Msg[] = [...mensajes, { role: "user", content: t }];
    setMensajes(nuevos); setTexto(""); setPensando(true);
    try {
      const r = await api<{ respuesta: string; pasos: Paso[]; propuestas: Propuesta[]; modelo: string }>("/int/control/chat", {
        method: "POST", auth: true, body: { mensajes: nuevos.map(({ role, content }) => ({ role, content })) },
      });
      setMensajes([...nuevos, { role: "assistant", content: r.respuesta || "(sin respuesta)", pasos: r.pasos, modelo: r.modelo, propuestas: (r.propuestas || []).map((p) => ({ ...p, estado: "pendiente" })) }]);
    } catch (e: any) {
      const code = e?.code || "error";
      setMensajes([...nuevos, { role: "assistant", content: code === "falta_HF_TOKEN" ? "Falta configurar HF_TOKEN en el Worker vants-integraciones (wrangler secret put HF_TOKEN)." : "No pude completar la consulta (" + code + ")." }]);
    } finally { setPensando(false); }
  };

  const confirmar = async (mi: number, pi: number) => {
    const set = (cambio: Partial<Propuesta>) => setMensajes((prev) => prev.map((m, i) => i !== mi ? m : { ...m, propuestas: m.propuestas!.map((p, j) => j !== pi ? p : { ...p, ...cambio }) }));
    const p = mensajes[mi].propuestas![pi];
    set({ estado: "enviando" });
    try {
      const r = await api<{ ok: boolean; url?: string }>("/int/control/accion", { method: "POST", auth: true, body: { tipo: p.tipo, datos: p.datos } });
      set({ estado: "hecha", resultado: r.url });
    } catch (e: any) { set({ estado: "error", resultado: e?.code || "error" }); }
  };

  return (
    <section className="panel flex flex-col" style={{ minHeight: 560 }} data-testid="control-chat">
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b" style={{ borderColor: "var(--linea-suave)" }}>
        <div className="flex items-center gap-3">
          <span className="ia-orbe" aria-hidden />
          <div>
            <div className="d-3">VANTS Control</div>
            <div className="small muted">Hugging Face · {estado?.modelo || "…"}</div>
          </div>
        </div>
        {mensajes.length > 0 && <button className="btn btn-sm btn-ghost" onClick={() => setMensajes([])}>Nueva conversación</button>}
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-5 grid gap-4 content-start" style={{ maxHeight: "62vh" }} aria-live="polite">
        {mensajes.length === 0 && (
          <div className="grid gap-3">
            <p className="muted">Pregúntame por el estado de la plataforma, los deploys, los repos de la organización o pídeme que prepare tareas de desarrollo. Todo lo que tenga efectos te lo propongo para que lo confirmes.</p>
            <div className="grid sm:grid-cols-2 gap-2">
              {SUGERENCIAS.map((s) => <button key={s} className="sugerencia text-left" onClick={() => enviar(s)}>{s}</button>)}
            </div>
          </div>
        )}
        {mensajes.map((m, i) => (
          <div key={i} className={"burbuja " + (m.role === "user" ? "burbuja-yo" : "burbuja-ia")}>
            {m.pasos && m.pasos.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {m.pasos.map((p, k) => <span key={k} className={"tag " + (p.ok ? "tag-ok" : "tag-rojo")}>{NOMBRE_HERRAMIENTA[p.herramienta] || p.herramienta}</span>)}
              </div>
            )}
            <div className="whitespace-pre-wrap">{m.content}</div>
            {m.propuestas?.map((p, j) => <TarjetaPropuesta key={j} p={p} onConfirmar={() => confirmar(i, j)} />)}
          </div>
        ))}
        {pensando && <div className="burbuja burbuja-ia muted"><span className="escribiendo"><i /><i /><i /></span> Consultando herramientas…</div>}
        <div ref={fin} />
      </div>

      <form className="flex gap-2 p-4 border-t" style={{ borderColor: "var(--linea-suave)" }} onSubmit={(e) => { e.preventDefault(); enviar(texto); }}>
        <label htmlFor="control-input" className="sr-only">Mensaje para VANTS Control</label>
        <textarea
          id="control-input" className="input flex-1" rows={1} style={{ minHeight: 46, height: 46, resize: "none" }}
          placeholder="Escribe una orden o pregunta…" value={texto} onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(texto); } }}
          data-testid="control-input"
        />
        <button className="btn btn-rojo" disabled={pensando || !texto.trim()} data-testid="control-enviar">Enviar</button>
      </form>
    </section>
  );
}

const CONEXIONES: [string, string][] = [
  ["hf", "Hugging Face (chat IA)"], ["github", "GitHub"], ["d1", "Base de datos D1"], ["faceit", "FACEIT"],
  ["igdb", "IGDB"], ["resend", "Resend (correo)"], ["discord_bot", "Bot de Discord"], ["discord", "Discord alertas"],
  ["pagerduty", "PagerDuty eventos"], ["pagerduty_api", "PagerDuty incidentes"], ["uptimerobot", "UptimeRobot"],
  ["cloudflare", "Cloudflare"], ["youtube", "YouTube"], ["vidiq", "vidIQ"],
];

function Conexiones({ estado }: { estado?: Estado }) {
  const activas = estado ? CONEXIONES.filter(([k]) => estado.claves[k]).length : 0;
  return (
    <section className="panel panel-pad grid gap-3" data-testid="control-conexiones">
      <div className="flex items-center justify-between">
        <div className="eyebrow">Conectores</div>
        {estado && <span className="small muted num">{activas}/{CONEXIONES.length}</span>}
      </div>
      <ul className="grid gap-1.5 small">
        {CONEXIONES.map(([k, label]) => (
          <li key={k} className="flex items-center justify-between gap-2">
            <span>{label}</span>
            {estado ? <span className={"tag " + (estado.claves[k] ? "tag-ok" : "")}>{estado.claves[k] ? "Activo" : "Sin clave"}</span> : <span className="tag">…</span>}
          </li>
        ))}
      </ul>
      {estado && <p className="small muted">Repos con acceso: {estado.repos.map((r) => r.split("/")[1]).join(", ")}</p>}
    </section>
  );
}

export default function Control() {
  const { status } = useAuth();
  const rol = useRol();
  const estado = useApi<Estado>(rol.data?.owner ? "/int/control/estado" : null, { auth: true });
  if (status === "cargando" || rol.isLoading) return <div className="wrap py-16"><Skel n={3} /></div>;
  if (!rol.data?.owner) {
    return <div className="wrap py-16"><Empty code="403 · solo organización" title="VANTS Control es solo para la organización" text="Esta consola de IA gestiona el desarrollo y la operación de la web." action={<Link href="/" className="link-arrow">Volver al inicio →</Link>} /></div>;
  }
  return (
    <>
      <PageHead eyebrow="Centro de mando · IA" title={<>VANTS <span style={{ color: "var(--rojo)" }}>Control</span></>} lead="IA de desarrollo y operación conectada a GitHub, Cloudflare, D1, FACEIT, IGDB, Resend, Discord, PagerDuty, UptimeRobot, YouTube y vidIQ, impulsada por modelos abiertos de Hugging Face." />
      <div className="wrap grid gap-5 lg:grid-cols-[1fr_340px] items-start pb-16">
        <Chat estado={estado.data} />
        <div className="grid gap-5">
          <Salud />
          <SincroValorant />
          <Conexiones estado={estado.data} />
        </div>
      </div>
    </>
  );
}
