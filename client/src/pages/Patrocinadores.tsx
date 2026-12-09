import { useRef, useState, type FormEvent } from "react";
import { Link } from "wouter";
import { api, pub } from "@/lib/api";
import { useApi } from "@/lib/useApi";

/**
 * Patrocinadores VANTS:
 * 1) Hero CRECE CON LA ESCENA COMPETITIVA con arte VANTS + callout "JUNTOS SOMOS MÁS"
 * 2) Vitrina MARCAS Y PLATAFORMAS EN VANTS (Discord, Twitch, FACEIT, Riot Games, Epic Games, Steam)
 * 3) TU MARCA DONDE SE COMPITE (3 pilares + estadio esports VANTS)
 * 4) ELIGE CÓMO PATROCINAR (4 niveles con acento rojo/oro/violeta/verde)
 * 5) ¿TIENES UNA IDEA? (POST /int/marcas → D1 + Discord) + cierre FORMA PARTE DE VANTS.
 */

const PATROCINADORES = [
  { nombre: "Discord", rol: "Comunidad oficial", logo: "brand/logo-discord-blanco.png", color: "#5865F2" },
  { nombre: "Twitch", rol: "Streaming en VANTS", logo: "brand/logo-twitch.svg", color: "#A970FF" },
  { nombre: "FACEIT", rol: "Competitivo", logo: "brand/logo-faceit-hd.png", color: "#FF5500" },
  { nombre: "Riot Games", rol: "Esports", logo: "brand/logo-riot.svg", color: "#FF1F3D" },
  { nombre: "Epic Games", rol: "Juegos y cuentas", logo: "brand/logo-epic.svg", color: "#F4F4F5" },
  { nombre: "Steam", rol: "Ecosistema PC", logo: "brand/logo-steam.svg", color: "#66C0F4" },
] as const;

const NIVELES = [
  {
    n: "Socio principal",
    etiqueta: "Patrocinador oficial",
    c: "#FF1F3D",
    icon: "crown",
    b: [
      "Presencia destacada en toda la plataforma",
      "Menciones en torneos, directos y eventos",
      "Logo en web, VANTS PC y la app Android",
      "Informes de alcance mensual y soporte prioritario",
    ],
  },
  {
    n: "Oro",
    etiqueta: "Partner",
    c: "#F5C044",
    icon: "star",
    b: [
      "Torneo propio o premio patrocinado",
      "Logo en brackets, web y comunidad",
      "Menciones en redes sociales y directos",
      "Participación en eventos y soporte preferencial",
    ],
  },
  {
    n: "Plata",
    etiqueta: "Colaborador",
    c: "#A855F7",
    icon: "spark",
    b: [
      "Logo en la página de patrocinadores",
      "Difusión en redes y publicaciones del circuito",
      "Códigos, sorteos y activaciones para jugadores",
      "Acceso a eventos comunitarios",
    ],
  },
  {
    n: "Comunidad",
    etiqueta: "Aliado estratégico",
    c: "#22C55E",
    icon: "shield",
    b: [
      "Integración de servicios y herramientas",
      "Colaboración en proyectos y torneos locales",
      "Promoción conjunta en Discord y comunidad",
      "Insignia de partner y beneficios a medida",
    ],
  },
] as const;

function TierIcon({ kind, color }: { kind: string; color: string }) {
  if (kind === "crown") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill={color} aria-hidden="true">
        <path d="M3 17L5 7l5 5 2-6 2 6 5-5 2 10H3zm1 2h16v2H4v-2z" />
      </svg>
    );
  }
  if (kind === "star") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill={color} aria-hidden="true">
        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 21 12 17.77 5.82 21 7 14.14l-5-4.87 6.91-1.01L12 2z" />
      </svg>
    );
  }
  if (kind === "spark") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" aria-hidden="true">
        <path d="M12 3l2.6 5.4L20 11l-5.4 2.6L12 19l-2.6-5.4L4 11l5.4-2.6L12 3z" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" aria-hidden="true">
      <path d="M12 2l7 4v6c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-4z" strokeLinejoin="round" />
      <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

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
      <div className="grid gap-3 py-4" role="status" data-testid="marcas-ok">
        <div className="eyebrow">Propuesta enviada</div>
        <h3 className="d-2">Hablamos <span style={{ color: "var(--rojo)" }}>pronto</span></h3>
        <p className="lead">{st.m}</p>
        <button type="button" className="btn btn-sm w-fit" onClick={() => { abierto.current = Date.now(); setSt({ k: "idle" }); }}>Enviar otra propuesta</button>
      </div>
    );
  }
  return (
    <form onSubmit={enviar} className="grid gap-4" data-testid="form-marcas">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="field"><label htmlFor="m-empresa">Nombre de la empresa *</label><input id="m-empresa" className="input" value={f.empresa} onChange={set("empresa")} maxLength={100} required placeholder="Tu marca o empresa" data-testid="input-marca-empresa" /></div>
        <div className="field"><label htmlFor="m-contacto">Tu nombre *</label><input id="m-contacto" className="input" value={f.contacto} onChange={set("contacto")} maxLength={80} required placeholder="Nombre y apellido" data-testid="input-marca-contacto" /></div>
        <div className="field"><label htmlFor="m-email">Correo electrónico *</label><input id="m-email" className="input" type="email" value={f.email} onChange={set("email")} maxLength={120} required placeholder="nombre@tumarca.com" data-testid="input-marca-email" /></div>
        <div className="field"><label htmlFor="m-web">Web (opcional)</label><input id="m-web" className="input" value={f.web} onChange={set("web")} maxLength={200} placeholder="https://tumarca.com" data-testid="input-marca-web" /></div>
        <div className="field"><label htmlFor="m-tipo">Tipo de colaboración *</label><select id="m-tipo" className="input" value={f.tipo} onChange={set("tipo")} data-testid="select-marca-tipo">{TIPOS.map((t) => <option key={t}>{t}</option>)}</select></div>
        <div className="field"><label htmlFor="m-nivel">Nivel que te interesa</label><select id="m-nivel" className="input" value={nivel} onChange={(e) => setNivel(e.target.value)} data-testid="select-marca-nivel">{NIVELES_FORM.map((t) => <option key={t}>{t}</option>)}</select></div>
        <div className="field sm:col-span-2">
          <label htmlFor="m-mensaje">Mensaje *</label>
          <textarea id="m-mensaje" className="input" rows={4} value={f.mensaje} onChange={set("mensaje")} maxLength={2000} required placeholder="Cuéntanos sobre tu idea: torneo propio, premios, activación en directos o presencia en las apps…" data-testid="input-marca-mensaje" />
          <span className="text-xs muted num">{f.mensaje.length}/2000</span>
        </div>
      </div>
      {/* Campo trampa anti-spam: invisible para personas */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <label htmlFor="m-sitio">No rellenar</label>
        <input id="m-sitio" tabIndex={-1} autoComplete="off" value={f.sitio} onChange={set("sitio")} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-xs muted">Tu información está segura con nosotros. Ver <Link href="/privacidad" className="underline">privacidad</Link>.</p>
        <button className="btn btn-rojo" disabled={st.k === "enviando"} data-testid="button-enviar-marca">{st.k === "enviando" ? "Enviando…" : "Enviar propuesta →"}</button>
      </div>
      {st.k === "error" && <span className="small" style={{ color: "#ff5468" }} role="alert">{st.m}</span>}
    </form>
  );
}

type ClipSubido = {
  id: string;
  titulo?: string | null;
  video?: string | null;
  url?: string | null;
  miniatura?: string | null;
  autor?: string | null;
  juego?: string | null;
};

export default function Patrocinadores() {
  const contacto = "#contacto";
  const [nivel, setNivel] = useState<string>("Aún no lo sé");
  const clipsQ = useApi<{ clips: ClipSubido[] }>("/int/clips/comunidad");
  const clipsSubidos = (clipsQ.data?.clips || []).filter((c) => Boolean(c.video || c.url));
  const [reproduciendo, setReproduciendo] = useState(false);
  const [clipIdx, setClipIdx] = useState(0);
  const clipActual = clipsSubidos.length > 0 ? clipsSubidos[clipIdx % clipsSubidos.length] : null;

  return (
    <div className="v5-soc-page">
      {/* 1. HERO PATROCINANTES */}
      <section className="v5-soc-hero v5-pat-hero">
        <img
          src={pub("img/social-connect-hero.jpg")}
          alt=""
          className="v5-soc-hero-bg"
          aria-hidden="true"
        />
        <div className="v5-soc-hero-scrim" aria-hidden="true" />
        <div className="wrap v5-soc-hero-in">
          <div className="v5-soc-hero-copy">
            <div className="v5-rk-eyebrow">Patrocinantes</div>
            <h1 className="v5-pat-title">
              CRECE CON LA ESCENA<br />
              <span style={{ color: "var(--rojo)" }}>COMPETITIVA</span>
            </h1>
            <p className="v5-soc-lead">
              Únete a nuestro programa de patrocinadores y lleva tu marca a jugadores, equipos y creadores de toda la comunidad VANTS.
            </p>
            <div className="flex flex-wrap gap-3 mt-6">
              <a href={contacto} className="btn btn-rojo" data-testid="pat-contacto">
                Quiero patrocinar →
              </a>
              <a href="#niveles" className="v5-pat-ghost-btn">
                <span>Ver beneficios</span>
                <span aria-hidden="true">▶</span>
              </a>
            </div>
          </div>

          <div className="v5-soc-callout" aria-hidden="true">
            <span>JUNTOS</span>
            <span>SOMOS <em className="rojo not-italic">MÁS</em></span>
          </div>
        </div>
      </section>

      {/* 2. MARCAS Y PLATAFORMAS EN VANTS */}
      <section className="wrap pt-10 pb-6" data-testid="pat-vitrina">
        <div className="v5-pat-sec-head">
          <div className="v5-pat-sec-title">
            <span className="v5-pat-bar" aria-hidden="true" />
            <h2>
              MARCAS Y PLATAFORMAS EN <span style={{ color: "var(--rojo)" }}>VANTS</span>
            </h2>
          </div>
          <a href={contacto} className="v5-soc-outline-btn">
            <span>Conoce a nuestros partners</span>
            <span aria-hidden="true">→</span>
          </a>
        </div>

        <div className="v5-pat-brands">
          {PATROCINADORES.map((p) => (
            <div
              key={p.nombre}
              className="v5-pat-brand-card"
              style={{ "--c": p.color } as React.CSSProperties}
              data-testid={"pat-marca-" + p.nombre.toLowerCase().replace(/\s+/g, "-")}
            >
              <img src={pub(p.logo)} alt={p.nombre} width={44} height={44} className="v5-pat-brand-logo" loading="eager" />
              <div className="grid gap-0.5">
                <div className="font-bold text-sm text-white">{p.nombre}</div>
                <div className="text-[11px] muted">{p.rol}</div>
              </div>
            </div>
          ))}
        </div>
        <p className="text-[11px] muted mt-3">Las marcas y logotipos mostrados pertenecen a sus respectivos propietarios.</p>
      </section>

      {/* 3. TU MARCA DONDE SE COMPITE */}
      <section className="wrap py-8">
        <div className="v5-pat-compite">
          <div className="grid gap-5 content-center">
            <div>
              <div className="v5-pat-sec-title mb-2">
                <span className="v5-pat-bar" aria-hidden="true" />
                <h2>
                  TU MARCA DONDE <span style={{ color: "var(--rojo)" }}>SE COMPITE</span>
                </h2>
              </div>
              <p className="small muted">
                Conecta con jugadores, creadores y equipos en un entorno competitivo profesional con torneos, directos y apps propias.
              </p>
            </div>
            <div className="grid gap-3.5">
              {[
                {
                  t: "Gran visibilidad",
                  d: "Tu marca presente en la web, VANTS PC + Clipper, directos y redes del circuito.",
                  ico: (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 2L2 19h20L12 2z" strokeLinejoin="round" />
                      <circle cx="12" cy="14" r="2" />
                    </svg>
                  ),
                },
                {
                  t: "Audiencia activa",
                  d: "Jugadores registrados con perfil, estadísticas verificadas de FACEIT y comunidad diaria.",
                  ico: (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <path d="M22 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
                    </svg>
                  ),
                },
                {
                  t: "Valor real",
                  d: "Informes de alcance medibles con inscripciones, partidas, visitas y activaciones reales.",
                  ico: (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 2l7 4v6c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-4z" strokeLinejoin="round" />
                    </svg>
                  ),
                },
              ].map((item) => (
                <div key={item.t} className="v5-pat-pillar">
                  <span className="v5-pat-pillar-ico" aria-hidden="true">{item.ico}</span>
                  <div>
                    <div className="font-bold text-sm text-white">{item.t}</div>
                    <p className="text-xs muted">{item.d}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {reproduciendo && clipActual ? (
            <div className="grid gap-2.5" data-testid="pat-clip-player">
              <div className="relative aspect-video rounded-[14px] overflow-hidden border" style={{ borderColor: "rgba(255,13,46,0.5)", background: "#000" }}>
                <video
                  key={clipActual.id}
                  src={clipActual.video || clipActual.url || undefined}
                  poster={clipActual.miniatura || undefined}
                  controls
                  autoPlay
                  playsInline
                  className="w-full h-full object-contain bg-black"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="truncate text-white font-semibold">
                  {clipActual.titulo || "Clip de la comunidad"}
                  {clipActual.autor ? <span className="muted font-normal"> · {clipActual.autor}</span> : null}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {clipsSubidos.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setClipIdx((i) => (i + 1) % clipsSubidos.length)}
                      data-testid="pat-clip-siguiente"
                    >
                      Siguiente clip →
                    </button>
                  )}
                  <Link href="/clips/recientes" className="btn btn-sm btn-ghost">
                    Ver todos
                  </Link>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => setReproduciendo(false)}
                    data-testid="pat-clip-cerrar"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          ) : clipActual ? (
            <button
              type="button"
              onClick={() => setReproduciendo(true)}
              className="v5-pat-arena-card cursor-pointer text-left w-full"
              data-testid="pat-ecosistema-card"
              aria-label={`Reproducir clip subido: ${clipActual.titulo || "Clip de la comunidad"}`}
            >
              <img src={pub("img/patrocinadores-arena.jpg")} alt="Ecosistema competitivo VANTS" loading="lazy" />
              <div className="v5-pat-arena-scrim" aria-hidden="true" />
              <div className="v5-pat-arena-overlay">
                <span className="v5-pat-play" aria-hidden="true">▶</span>
                <div className="font-bold text-base text-white">Descubre el ecosistema VANTS</div>
                <span className="text-xs" style={{ color: "#ff5468" }}>
                  Ver clip subido{clipActual.autor ? ` · ${clipActual.autor}` : ""} ›
                </span>
              </div>
            </button>
          ) : (
            <Link href="/clips/recientes" className="v5-pat-arena-card" data-testid="pat-ecosistema-card">
              <img src={pub("img/patrocinadores-arena.jpg")} alt="Ecosistema competitivo VANTS" loading="lazy" />
              <div className="v5-pat-arena-scrim" aria-hidden="true" />
              <div className="v5-pat-arena-overlay">
                <span className="v5-pat-play" aria-hidden="true">▶</span>
                <div className="font-bold text-base text-white">Descubre el ecosistema VANTS</div>
                <span className="text-xs" style={{ color: "#ff5468" }}>Ver clips de la comunidad ›</span>
              </div>
            </Link>
          )}
        </div>
      </section>

      {/* 4. ELIGE CÓMO PATROCINAR */}
      <section id="niveles" className="wrap py-8 scroll-mt-24">
        <div className="v5-pat-sec-title mb-6">
          <span className="v5-pat-bar" aria-hidden="true" />
          <h2>
            ELIGE CÓMO <span style={{ color: "var(--rojo)" }}>PATROCINAR</span>
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-testid="pat-niveles">
          {NIVELES.map((v, i) => (
            <div
              key={v.n}
              className={"v5-pat-tier" + (i === 0 ? " destacado" : "")}
              style={{ "--c": v.c } as React.CSSProperties}
            >
              <div className="v5-pat-tier-head">
                <TierIcon kind={v.icon} color={v.c} />
                <div>
                  <div className="v5-pat-tier-name" style={{ color: v.c }}>{v.etiqueta}</div>
                  <div className="text-[11px] muted uppercase tracking-wider">{v.n}</div>
                </div>
              </div>
              <ul className="grid gap-2.5 mt-3 mb-5">
                {v.b.map((x) => (
                  <li key={x} className="text-xs flex items-start gap-2 text-[var(--gris-1)]">
                    <span style={{ color: v.c, fontWeight: 800 }}>✓</span>
                    <span>{x}</span>
                  </li>
                ))}
              </ul>
              <a
                href={contacto}
                onClick={() => setNivel(v.n)}
                className={"v5-pat-tier-btn mt-auto" + (i === 0 ? " primario" : "")}
                data-testid={"pat-consultar-" + i}
              >
                CONTACTAR →
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* 5. ¿TIENES UNA IDEA? */}
      <section id="contacto" className="wrap py-8 scroll-mt-24" data-testid="pat-formulario">
        <div className="v5-pat-form-shell">
          <div className="grid gap-4 content-start">
            <div className="flex items-start gap-3">
              <span className="v5-pat-idea-ico" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--rojo)" strokeWidth="2">
                  <path d="M9 18h6M10 22h4M12 2a7 7 0 00-4 12.7V17h8v-2.3A7 7 0 0012 2z" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <div>
                <h2 className="d-2">¿TIENES UNA <span style={{ color: "var(--rojo)" }}>IDEA?</span></h2>
                <p className="small muted mt-1">Cuéntanos tu propuesta y forma parte del futuro competitivo de VANTS.</p>
              </div>
            </div>
            <div className="v5-pat-idea-pill">
              <span className="dot-live" aria-hidden="true" />
              <span>PROPUESTA DE PATROCINIO</span>
            </div>
            <ul className="grid gap-2 pt-1">
              {[
                "Respuesta directa del equipo en pocos días",
                "Propuesta a medida para tu marca",
                "Datos reales de alcance y activaciones",
              ].map((x) => (
                <li key={x} className="text-xs muted flex items-center gap-2">
                  <span style={{ color: "var(--rojo)" }}>◆</span>
                  <span>{x}</span>
                </li>
              ))}
            </ul>
          </div>

          <FormularioMarcas nivel={nivel} setNivel={setNivel} />
        </div>
      </section>

      {/* 6. CIERRE: FORMA PARTE DE VANTS */}
      <section className="wrap pt-4 pb-16">
        <div className="v5-pat-final">
          <img src={pub("img/patrocinadores-arena.jpg")} alt="" className="v5-pat-final-bg" aria-hidden="true" />
          <div className="v5-pat-final-scrim" aria-hidden="true" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <img src={pub("brand/vants-emblema-v.png")} alt="" width={40} height={40} className="shrink-0" style={{ objectFit: "contain" }} />
              <div>
                <h2 className="v5-pat-final-title">
                  FORMA PARTE DE <span style={{ color: "var(--rojo)" }}>VANTS</span>
                </h2>
                <p className="small muted">Juntos hacemos crecer el gaming competitivo en Latinoamérica.</p>
              </div>
            </div>
            <a href={contacto} className="v5-soc-discord-btn">
              <span>Únete ahora</span>
              <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
