import { useRef, useState, type FormEvent } from "react";
import { Ico } from "@/components/Ico";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/lib/useApi";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { fechaDb } from "@/lib/creditos";
import { EVENTO_IA } from "@/lib/panel";
import { SeccionesCompras } from "./comprasNav";
import "./inventario.css";
import "./compras.css";

/**
 * /soporte · «Soporte al jugador» (diseño «Player Support»): categorías,
 * envío de tickets (POST /int/soporte → canal de staff en Discord),
 * tus tickets (GET /int/soporte/mios), ayuda IA y comunidad.
 */

type Consulta = { id: string; categoria: string; asunto: string; mensaje: string; estado: string; estado_txt: string; creado: string };

const CATEGORIAS = [
  { c: "Cuenta y acceso", i: "escudo-llave", d: "Inicio de sesión, perfil y recuperación" },
  { c: "Cuentas vinculadas", i: "mando", d: "Riot, FACEIT, Discord, Twitch y Kick" },
  { c: "Torneos y equipos", i: "clasificacion", d: "Inscripciones, resultados y plantillas" },
  { c: "Planes y pagos", i: "billetes", d: "Cobros, planes, créditos y reembolsos" },
  { c: "Reportar jugador", i: "aviso", d: "Trampas, conducta o suplantación" },
  { c: "Otro", i: "video-chat", d: "Ideas, fallos de la web o cualquier otra cosa" },
] as const;

const FAQ = [
  { q: "¿Cómo vinculo mi cuenta de Riot?", to: "/riot" },
  { q: "¿Dónde conecto FACEIT, Discord o Twitch?", to: "/perfil/cuentas" },
  { q: "¿Cómo inscribo a mi equipo en un torneo?", to: "/torneos" },
  { q: "¿Qué incluye cada plan y cómo lo cancelo?", to: "/membresias" },
  { q: "¿Dónde veo mis pagos y créditos?", to: "/transacciones" },
  { q: "¿Cómo gano créditos?", to: "/inventario" },
  { q: "Configura tu perfil y cuentas vinculadas", to: "/perfil/ajustes" },
  { q: "Privacidad y datos de mi cuenta", to: "/privacidad" },
];

const ERR: Record<string, string> = {
  categoria_invalida: "Elige una categoría de la lista.",
  asunto_corto: "Escribe un asunto (mínimo 4 caracteres).",
  mensaje_corto: "Describe tu consulta (mínimo 10 caracteres).",
  demasiadas_consultas: "Has enviado 5 consultas en las últimas 24 horas. Espera o escríbenos en Discord.",
  sin_sesion: "Tu sesión expiró. Vuelve a iniciar sesión.",
};
const DISCORD = "https://discord.gg/7HdrQffZUj";

function claseEstado(e: string) {
  return e === "resuelta" ? "ok" : e === "en_revision" ? "esp" : "esp";
}

export default function SoporteJugador() {
  const { status, login } = useAuth();
  const dentro = status === "autenticado";
  const qc = useQueryClient();
  const q = useApi<{ consultas: Consulta[] }>("/int/soporte/mios", { auth: true, enabled: dentro });
  const [buscar, setBuscar] = useState("");
  const [categoria, setCategoria] = useState<string>(CATEGORIAS[0].c);
  const [asunto, setAsunto] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [st, setSt] = useState<{ k: "idle" | "enviando" | "ok" | "mal"; m?: string }>({ k: "idle" });
  const formRef = useRef<HTMLFormElement>(null);

  const consultas = q.data?.consultas || [];
  const t = buscar.trim().toLowerCase();
  const faq = t ? FAQ.filter((f) => f.q.toLowerCase().includes(t)) : FAQ;
  const cats = t ? CATEGORIAS.filter((x) => (x.c + " " + x.d).toLowerCase().includes(t)) : CATEGORIAS;

  function elegir(c: string) {
    setCategoria(c);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!dentro) { login({ returnTo: "/soporte" }); return; }
    const a = asunto.trim(), m = mensaje.trim();
    if (a.length < 4 || m.length < 10) { setSt({ k: "mal", m: "Escribe un asunto (mín. 4 caracteres) y describe tu consulta (mín. 10)." }); return; }
    setSt({ k: "enviando" });
    try {
      const r = await api<{ id: string }>("/int/soporte", { method: "POST", auth: true, body: { categoria, asunto: a, mensaje: m } });
      setAsunto(""); setMensaje("");
      setSt({ k: "ok", m: `Ticket ${r.id} enviado. El equipo de soporte ya lo tiene y te responderá lo antes posible.` });
      qc.invalidateQueries({ queryKey: ["/int/soporte/mios", true] });
      void q.refetch();
    } catch (err: any) {
      setSt({ k: "mal", m: ERR[err?.code] || "No se pudo enviar (" + (err?.code || "error") + "). Inténtalo de nuevo o escríbenos en Discord." });
    }
  }

  return (
    <section className="iv wrap" data-testid="soporte">
      <SeccionesCompras actual="/soporte" />
      <div className="iv-cab">
        <h1 className="iv-h1"><Ico n="t-soporte" className="vi-titulo" />Soporte al jugador</h1>
        <span className="iv-chip">Ayuda y tickets</span>
        <input className="cp-input cp-buscar" type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Busca un tema o una pregunta…" aria-label="Buscar en la ayuda" data-testid="input-buscar-ayuda" />
      </div>

      <div className="iv-grid">
        <div className="iv-izq">
          <div className="iv-caja">
            <h2 className="iv-h2">Categorías de ayuda</h2>
            {cats.length ? (
              <div className="cp-cats">
                {cats.map((x) => (
                  <button key={x.c} type="button" className={"cp-cat" + (categoria === x.c ? " on" : "")} onClick={() => elegir(x.c)} data-testid={"cat-" + x.c}>
                    <Ico n={x.i} className="cp-cat-ico" />
                    <span><b>{x.c}</b><small>{x.d}</small></span>
                  </button>
                ))}
              </div>
            ) : <p className="iv-vacio">Ninguna categoría coincide con «{buscar}».</p>}
          </div>

          <form ref={formRef} className="iv-caja cp-form" onSubmit={enviar} data-testid="form-ticket">
            <h2 className="iv-h2" style={{ marginBottom: 4 }}>Enviar un ticket</h2>
            <div className="cp-form-2">
              <select className="cp-input" value={categoria} onChange={(e) => setCategoria(e.target.value)} aria-label="Categoría">
                {CATEGORIAS.map((x) => <option key={x.c} value={x.c}>{x.c}</option>)}
              </select>
              <input className="cp-input" value={asunto} onChange={(e) => setAsunto(e.target.value)} maxLength={120} placeholder="Asunto" aria-label="Asunto" data-testid="input-asunto" />
            </div>
            <textarea className="cp-input" value={mensaje} onChange={(e) => setMensaje(e.target.value)} maxLength={1200} placeholder="Describe el problema: tu nick, el torneo o la partida y cualquier detalle útil…" aria-label="Descripción" data-testid="input-mensaje" />
            <div className="cp-form-pie">
              <small style={{ color: "#6b7682" }}>{mensaje.length}/1200 · máximo 5 tickets al día</small>
              <button className="cp-cta" disabled={st.k === "enviando"} data-testid="button-enviar-ticket">
                {st.k === "enviando" ? "Enviando…" : dentro ? "Enviar ticket" : "Inicia sesión para enviar"}
                <small>Llega al momento al equipo de soporte</small>
              </button>
            </div>
            {st.m && <p className={"cp-msg " + (st.k === "ok" ? "ok" : "mal")} role={st.k === "ok" ? "status" : "alert"}>{st.m}</p>}
          </form>
        </div>

        <aside className="iv-izq">
          <div className="iv-caja">
            <h2 className="iv-h2">Recursos útiles</h2>
            <div className="cp-faq">
              {faq.map((f) => <Link key={f.q} href={f.to}>{f.q}<span aria-hidden="true">›</span></Link>)}
              {!faq.length && <p className="iv-vacio">No hay preguntas con «{buscar}». Envía un ticket y te ayudamos.</p>}
            </div>
            <div className="cp-chat">
              <em>● 24/7</em>
              <b><Ico n="chat-vivo" className="cp-chat-ico" />Ayuda inmediata</b>
              <p>Pregunta a la IA de VANTS por cualquier sección de la web, o habla con la comunidad y el staff en Discord.</p>
              <div className="cp-fila">
                <button type="button" className="cp-btn" onClick={() => window.dispatchEvent(new Event(EVENTO_IA))} data-testid="button-abrir-ia">Abrir ayuda IA</button>
                <a className="cp-btn" href={DISCORD} target="_blank" rel="noopener noreferrer" style={{ textAlign: "center" }}>Discord</a>
              </div>
            </div>
          </div>

          <div className="iv-caja">
            <div className="cp-cab"><h2 className="iv-h2">Mis tickets</h2>{dentro && consultas.length > 0 && <span className="iv-chip">{consultas.length}</span>}</div>
            {!dentro ? (
              <p className="iv-vacio">Inicia sesión para ver el estado de tus tickets.</p>
            ) : q.isLoading ? <p className="iv-vacio">Cargando…</p> : consultas.length ? (
              <div className="cp-tickets">
                {consultas.slice(0, 8).map((x) => (
                  <div key={x.id} className="cp-ticket">
                    <span className={"cp-estado " + claseEstado(x.estado)}>{x.estado_txt || x.estado}</span>
                    <div>
                      <b>{x.asunto}</b>
                      <small>{x.id} · {x.categoria} · {fechaDb(x.creado)?.toLocaleDateString("es-ES", { day: "numeric", month: "short" }) || ""}</small>
                    </div>
                  </div>
                ))}
              </div>
            ) : <p className="iv-vacio">No has enviado tickets. Si algo falla, cuéntanoslo con el formulario.</p>}
          </div>
        </aside>
      </div>
    </section>
  );
}
