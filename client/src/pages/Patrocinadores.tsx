import { useRef, useState, type FormEvent } from "react";
import { Link } from "wouter";
import { api, pub } from "@/lib/api";

/**
 * Patrocinadores VANTS: vitrina destacada arriba con el ecosistema conectado,
 * por qué patrocinar, niveles de patrocinio y formulario de contacto para marcas
 * (POST /int/marcas → D1 + canal de marcas del Discord de VANTS).
 */

const PATROCINADORES = [
  { nombre: "Discord", rol: "Comunidad y voz", logo: "brand/logo-discord-blanco.png", color: "#5865F2" },
  { nombre: "Epic Games", rol: "Juegos y cuentas", logo: "brand/logo-epic.svg", color: "#F4F4F5" },
  { nombre: "FACEIT", rol: "Competitivo y rangos", logo: "brand/logo-faceit-hd.png", color: "#FF5500" },
  { nombre: "Steam", rol: "Ecosistema PC", logo: "brand/logo-steam.svg", color: "#66C0F4" },
] as const;

const NIVELES = [
  { n: "Socio principal", c: "#FF1F3D", d: "Naming de la temporada y presencia en todo el ecosistema.", b: ["Nombre en el circuito y en cada torneo", "Logo en la web, VANTS PC y la app Android", "Activaciones en directos y redes", "Informe de alcance mensual"] },
  { n: "Oro", c: "#F5C044", d: "Torneo propio o premio patrocinado.", b: ["Torneo con tu marca", "Logo en brackets y retransmisiones", "Menciones en directos", "Informe de alcance por torneo"] },
  { n: "Plata", c: "#C9D3DE", d: "Visibilidad constante en la comunidad.", b: ["Logo en la página de patrocinadores", "Publicaciones en redes", "Códigos y sorteos para jugadores"] },
  { n: "Comunidad", c: "#3DDC84", d: "Marcas y creadores que apoyan la escena local.", b: ["Mención en la comunidad", "Participación en eventos", "Insignia de partner en la plataforma"] },
];


/* ---------------- Formulario para marcas ---------------- */
const TIPOS = ["Patrocinio", "Colaboración", "Idea o propuesta", "Otro"] as const;
const NIVELES_FORM = ["Socio principal", "Oro", "Plata", "Comunidad", "Aún no lo sé"] as const;
const ERR_MARCAS: Record<string, string> = {
  empresa_corta: "Escribe el nombre de la empresa o marca.",
  contacto_corto: "Escribe tu nombre.",
  email_invalido: "Revisa el email: no parece válido.",
  tipo_invalido: "Elige el tipo de propuesta.",
  mensaje_corto: "Cuéntanos un poco más (mínimo 20 caracteres).",
  web_invalida: "La web no parece válida (ej. https://tumarca.com).",
  demasiado_rapido: "Espera unos segundos y vuelve a enviarlo.",
  demasiadas_propuestas: "Ya hemos recibido varias propuestas desde tu conexión. Inténtalo más tarde.",
};

function FormularioMarcas({ nivel, setNivel }: { nivel: string; setNivel: (v: string) => void }) {
  const abierto = useRef(Date.now());
  const [f, setF] = useState({ empresa: "", contacto: "", email: "", web: "", tipo: "Patrocinio", mensaje: "", sitio: "" });
  const [st, setSt] = useState<{ k: "idle" | "enviando" | "ok" | "error"; m?: string }>({ k: "idle" });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setSt({ k: "enviando" });
    try {
      const r = await api<{ id: string }>("/int/marcas", { method: "POST", body: { ...f, nivel, abierto: abierto.current } });
      setSt({ k: "ok", m: `¡Gracias! Hemos recibido tu propuesta (${r.id}). El equipo de VANTS te escribirá a ${f.email} muy pronto.` });
      setF({ empresa: "", contacto: "", email: "", web: "", tipo: "Patrocinio", mensaje: "", sitio: "" });
    } catch (err: any) {
      setSt({ k: "error", m: ERR_MARCAS[err?.code] || "No se pudo enviar (" + (err?.code || "error") + "). Inténtalo de nuevo en unos minutos." });
    }
  };
  if (st.k === "ok") {
    return (
      <div className="panel panel-pad grid gap-3" role="status" data-testid="marcas-ok">
        <div className="eyebrow">Propuesta enviada</div>
        <h3 className="d-2">Hablamos <span style={{ color: "var(--rojo)" }}>pronto</span></h3>
        <p className="lead">{st.m}</p>
        <button type="button" className="btn btn-sm w-fit" onClick={() => { abierto.current = Date.now(); setSt({ k: "idle" }); }}>Enviar otra propuesta</button>
      </div>
    );
  }
  return (
    <form onSubmit={enviar} className="panel panel-pad grid gap-4" data-testid="form-marcas">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="field"><label htmlFor="m-empresa">Empresa o marca</label><input id="m-empresa" className="input" value={f.empresa} onChange={set("empresa")} maxLength={100} required placeholder="Tu marca" data-testid="input-marca-empresa" /></div>
        <div className="field"><label htmlFor="m-contacto">Tu nombre</label><input id="m-contacto" className="input" value={f.contacto} onChange={set("contacto")} maxLength={80} required placeholder="Nombre y apellido" data-testid="input-marca-contacto" /></div>
        <div className="field"><label htmlFor="m-email">Email de contacto</label><input id="m-email" className="input" type="email" value={f.email} onChange={set("email")} maxLength={120} required placeholder="nombre@tumarca.com" data-testid="input-marca-email" /></div>
        <div className="field"><label htmlFor="m-web">Web (opcional)</label><input id="m-web" className="input" value={f.web} onChange={set("web")} maxLength={200} placeholder="https://tumarca.com" data-testid="input-marca-web" /></div>
        <div className="field"><label htmlFor="m-tipo">¿Qué nos propones?</label><select id="m-tipo" className="input" value={f.tipo} onChange={set("tipo")} data-testid="select-marca-tipo">{TIPOS.map((t) => <option key={t}>{t}</option>)}</select></div>
        <div className="field"><label htmlFor="m-nivel">Nivel que te interesa</label><select id="m-nivel" className="input" value={nivel} onChange={(e) => setNivel(e.target.value)} data-testid="select-marca-nivel">{NIVELES_FORM.map((t) => <option key={t}>{t}</option>)}</select></div>
        <div className="field sm:col-span-2">
          <label htmlFor="m-mensaje">Tu idea o propuesta</label>
          <textarea id="m-mensaje" className="input" rows={5} value={f.mensaje} onChange={set("mensaje")} maxLength={2000} required placeholder="Cuéntanos qué te gustaría hacer con VANTS: torneo propio, premios, activación en directos, producto para jugadores…" data-testid="input-marca-mensaje" />
          <span className="text-xs muted num">{f.mensaje.length}/2000</span>
        </div>
      </div>
      {/* Campo trampa anti-spam: invisible para personas */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <label htmlFor="m-sitio">No rellenar</label>
        <input id="m-sitio" tabIndex={-1} autoComplete="off" value={f.sitio} onChange={set("sitio")} />
      </div>
      <p className="text-xs muted">Usaremos estos datos solo para responder a tu propuesta. Ver <Link href="/privacidad" className="underline">privacidad</Link>.</p>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn btn-rojo a4-btn-grande" disabled={st.k === "enviando"} data-testid="button-enviar-marca">{st.k === "enviando" ? "Enviando…" : "Enviar propuesta"}</button>
        {st.k === "error" && <span className="small" style={{ color: "#ff5468" }} role="alert">{st.m}</span>}
      </div>
    </form>
  );
}

export default function Patrocinadores() {
  const contacto = "#contacto";
  const [nivel, setNivel] = useState<string>("Aún no lo sé");

  return (
    <>
      <section className="v4-pat-hero">
        <div className="wrap relative py-16 md:py-24">
          <div className="eyebrow">Patrocinadores</div>
          <h1 className="d-hero mt-4" style={{ fontSize: "clamp(2.6rem, 7vw, 5.5rem)" }}>Crece con la escena<br /><span className="texto-degradado">competitiva</span></h1>
          <p className="lead mt-6">VANTS conecta marcas con jugadores, equipos y creadores de Latinoamérica: torneos, directos, apps propias y una comunidad que compite cada semana.</p>
          <div className="flex flex-wrap gap-3 mt-8">
            <a href={contacto} className="btn btn-rojo a4-btn-grande" data-testid="pat-contacto">Quiero patrocinar</a>
            <a href="#niveles" className="btn a4-btn-grande">Ver niveles</a>
          </div>
        </div>
      </section>

      <section className="wrap py-12" data-testid="pat-vitrina">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <div className="eyebrow mb-2">Nuestros patrocinadores</div>
            <h2 className="d-2">Marcas y plataformas en <span style={{ color: "var(--rojo)" }}>VANTS</span></h2>
          </div>
          <a href={contacto} className="link-arrow">Sumar tu marca →</a>
        </div>
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          {PATROCINADORES.map((p) => (
            <div
              key={p.nombre}
              className="v4-pat-marca"
              style={{ "--c": p.color } as React.CSSProperties}
              data-testid={"pat-marca-" + p.nombre.toLowerCase().replace(/\s+/g, "-")}
            >
              <img src={pub(p.logo)} alt={p.nombre} width={52} height={52} className="v4-pat-marca-logo" loading="eager" />
              <div className="grid gap-0.5">
                <div className="d-3" style={{ fontSize: "1.05rem" }}>{p.nombre}</div>
                <div className="text-xs muted">{p.rol}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="v4-vitrina-cta">
          <div>
            <div className="small" style={{ fontWeight: 700 }}>Este espacio también es para tu marca</div>
            <p className="text-xs muted">Patrocinadores oficiales de la temporada y plataformas conectadas al ecosistema VANTS.</p>
          </div>
          <a href={contacto} className="btn btn-sm btn-rojo">Reservar lugar</a>
        </div>
        <p className="text-xs muted mt-3">Las marcas y logotipos mostrados pertenecen a sus respectivos propietarios.</p>
      </section>

      <section className="wrap py-14">
        <div className="eyebrow mb-2">Por qué VANTS</div>
        <h2 className="d-2 mb-6">Tu marca donde <span style={{ color: "var(--rojo)" }}>se compite</span></h2>
        <div className="grid gap-3 md:grid-cols-3">
          {[
            ["Audiencia que juega", "Jugadores registrados con perfil, equipo y estadísticas verificadas de FACEIT y Riot."],
            ["Ecosistema propio", "Web, VANTS PC + Clipper y app Android: tu marca en cada pantalla del jugador."],
            ["Medible", "Informes de alcance con datos reales de inscripciones, directos y visitas."],
          ].map(([t, d]) => (
            <div key={t} className="bento-card" style={{ minHeight: 160 }}>
              <div className="d-3">{t}</div>
              <p className="muted small">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="niveles" className="wrap py-10 scroll-mt-24">
        <div className="eyebrow mb-2">Niveles</div>
        <h2 className="d-2 mb-6">Elige cómo <span style={{ color: "var(--rojo)" }}>sumarte</span></h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="pat-niveles">
          {NIVELES.map((v, i) => (
            <div key={v.n} className={"v4-nivel" + (i === 0 ? " destacado" : "")} style={{ "--c": v.c } as React.CSSProperties}>
              <div className="d-3" style={{ color: v.c }}>{v.n}</div>
              <p className="small muted">{v.d}</p>
              <ul className="grid gap-2 mt-2">
                {v.b.map((x) => <li key={x} className="small flex gap-2"><span style={{ color: v.c }}>◆</span>{x}</li>)}
              </ul>
              <a href={contacto} onClick={() => setNivel(v.n)} className={"btn btn-sm mt-auto " + (i === 0 ? "btn-rojo" : "")} data-testid={"pat-consultar-" + i}>Consultar</a>
            </div>
          ))}
        </div>
      </section>

      <section id="contacto" className="wrap py-10 scroll-mt-24" data-testid="pat-formulario">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr] items-start">
          <div className="grid gap-4 content-start">
            <div className="eyebrow">Contacto para marcas</div>
            <h2 className="d-2">Cuéntanos tu <span style={{ color: "var(--rojo)" }}>idea</span></h2>
            <p className="lead">Patrocinios, colaboraciones, torneos con tu marca o cualquier idea para la comunidad. La propuesta llega directo al equipo de VANTS y te respondemos por email.</p>
            <ul className="grid gap-2">
              {["Respuesta del equipo en pocos días", "Propuesta a medida para tu marca", "Datos reales de alcance de la comunidad"].map((x) => <li key={x} className="small flex gap-2"><span style={{ color: "var(--rojo)" }}>◆</span>{x}</li>)}
            </ul>
          </div>
          <FormularioMarcas nivel={nivel} setNivel={setNivel} />
        </div>
      </section>

      <section className="wrap py-14">
        <div className="a4-final">
          <div className="relative grid gap-6 md:grid-cols-[1.4fr_1fr] items-center">
            <div>
              <div className="eyebrow">Hablemos</div>
              <h2 className="d-1 mt-3">Arma tu <span className="texto-degradado">temporada</span> con VANTS</h2>
              <p className="lead mt-4">Te preparamos una propuesta a medida: torneo propio, premios, activaciones en directos o presencia en las apps.</p>
            </div>
            <div className="grid gap-3">
              <a href={contacto} className="btn btn-rojo a4-btn-grande w-full">Quiero patrocinar</a>
              <Link href="/torneos" className="btn a4-btn-grande w-full">Ver torneos</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
