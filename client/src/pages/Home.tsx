import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { pub, type Tournament } from "@/lib/api";
import { useDirectosLive } from "@/components/DirectosLive";
import { compacto } from "@/lib/portada";
import { useAuth } from "@/lib/auth";
import { torneosPorJuego } from "@/lib/juegos";
import { MARCAS_VANTS } from "@/lib/marcas";
import { CATALOGO_VANTS } from "@/lib/tiendaCatalogo";
import { VANTS_LOGO_PNG } from "@/components/ui-vants";
import { ArrowRight, Crosshair, Gamepad2, Radio, Send, Trophy, Users } from "lucide-react";
import { EmblemaRango } from "@/components/EmblemaRango";
import { RANGOS } from "@/lib/rangos";
import { abrirAsistente, cifraCorta, useCifrasGlobales, useRangoVants, type Cifra } from "@/lib/panel";

/* ============================================================
   Portada VANTS · v5 (estilo "arena de país")
   Sin sesión: hero centrado negro/rojo con cifras reales,
   cómo empezar en 3 pasos, recargas (pronto) y patrocinantes.
   Con sesión: saludo "HOLA, {nick}" sobre el trofeo, con un botón que rota
   entre las acciones destacadas y accesos rápidos, encima de las mismas secciones.
   En ambos: franja de juego limpio (VANTS Shield).
   ============================================================ */

const sinMovimiento = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Contador que sube hasta `n` al aparecer en pantalla. */
function Cifra({ n, cargando }: { n: number; cargando?: boolean }) {
  const [v, setV] = useState(n);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (cargando) return;
    setV(n);
    if (sinMovimiento() || n === 0) return;
    let raf = 0;
    const el = ref.current;
    const arrancar = () => {
      const t0 = performance.now();
      setV(0);
      const paso = (t: number) => {
        const p = Math.min(1, (t - t0) / 900);
        setV(Math.round(n * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(paso);
      };
      raf = requestAnimationFrame(paso);
    };
    if (!el || typeof IntersectionObserver === "undefined") { arrancar(); return () => cancelAnimationFrame(raf); }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { arrancar(); io.disconnect(); } });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [n, cargando]);
  return <span ref={ref} className="num">{cargando ? "—" : compacto(v)}</span>;
}

/** Fecha de hoy en mayúsculas estilo "LUNES, 7 DIC". */
function fechaHoy(): string {
  try {
    return new Date().toLocaleDateString("es-VE", { weekday: "long", day: "numeric", month: "short" }).toUpperCase();
  } catch {
    return "";
  }
}

type Slide = { cta: string; texto: string; href: string };

/** Saludo del jugador: trofeo de fondo, «Hola, NICK» y un botón que rota entre las acciones destacadas cada 6 s. */
function HeroSaludo({ nick, slides }: { nick: string; slides: Slide[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (sinMovimiento() || slides.length < 2) return;
    const t = setInterval(() => setI((v) => (v + 1) % slides.length), 6000);
    return () => clearInterval(t);
  }, [slides.length]);
  const s = slides[Math.min(i, slides.length - 1)];
  return (
    <div className="a6-hero" data-testid="home-banners">
      <img className="a6-hero-fondo" src={pub("img/home-trofeo-fondo.webp")} alt="" aria-hidden />
      <img className="a6-hero-trofeo" src={pub("img/home-trofeo.webp")} alt="" aria-hidden />
      <div className="a6-hero-txt">
        <div className="a5-fecha">{fechaHoy()}</div>
        <h1 className="a6-saludo">
          Hola,{" "}
          <span className="a6-nick">
            <span className="roja">{nick}</span> <span className="a6-mano" aria-hidden>👋</span>
          </span>
        </h1>
        <p className="a6-sub">¿Listo para competir hoy?</p>
        <Link href={s.href} className="a6-cta" key={i} title={s.texto}>
          <svg viewBox="0 0 12 14" aria-hidden><path d="M0 0 12 7 0 14Z" fill="currentColor" /></svg>
          <span>{s.cta}</span>
        </Link>
        <div className="a5-dots" role="tablist" aria-label="Acciones destacadas">
          {slides.map((x, k) => (
            <button key={k} type="button" className={"a5-dot" + (k === i ? " activo" : "")} aria-label={x.cta} aria-selected={k === i} onClick={() => setI(k)} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Marquesina con el manifiesto y los juegos del circuito. */
function Marquee({ items }: { items: string[] }) {
  const pista = items.map((t, i) => (
    <span key={t + i} className="flex items-center gap-6 pr-6 shrink-0">
      <span className="font-bold tracking-wider" style={{ fontFamily: "var(--f-display)", textTransform: "uppercase", fontSize: "0.95rem", color: "var(--gris-2)" }}>{t}</span>
      <span aria-hidden style={{ color: "var(--rojo)" }}>◆</span>
    </span>
  ));
  return (
    <div className="marquee border-y py-3 select-none" style={{ borderColor: "var(--linea-suave)", background: "var(--grafito-1)" }} aria-hidden="true" data-testid="home-marquee">
      <div className="marquee-pista"><div className="flex shrink-0">{pista}</div><div className="flex shrink-0">{pista}</div></div>
    </div>
  );
}

/* ---------- Sección: cómo empezar en 3 pasos ---------- */
function Pasos() {
  const pasos = [
    {
      t: "Crea tu cuenta",
      s: "Con Google o tu correo, en menos de un minuto.",
      d: "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z",
    },
    {
      t: "Arma tu equipo",
      s: "O compite solo: los rankeds y la sala te esperan.",
      d: "M16 11a4 4 0 10-8 0M4 21a8 8 0 0116 0M12 3v4",
    },
    {
      t: "Inscríbete y juega",
      s: "Sigue tu partida y el cuadro en vivo desde el teléfono.",
      d: "M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0z",
    },
  ];
  return (
    <section className="wrap py-14 md:py-20" data-testid="home-pasos">
      <div className="grid justify-items-center gap-3 mb-8">
        <span className="a5-ceja">Así funciona</span>
        <h2 className="a5-titulo-seccion">Empieza en <span className="roja">3 pasos</span></h2>
      </div>
      <div className="a5-pasos">
        {pasos.map((p, i) => (
          <div key={p.t} className="a5-paso reveal" style={{ animationDelay: `${i * 90}ms` }}>
            <span className="a5-paso-num" aria-hidden>{i + 1}</span>
            <span className="a5-paso-ico">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={p.d} /></svg>
            </span>
            <div className="d-3">{p.t}</div>
            <p className="small muted">{p.s}</p>
          </div>
        ))}
      </div>
      <div className="flex justify-center mt-8">
        <Link href="/registro" className="btn btn-rojo">Crear cuenta gratis</Link>
      </div>
    </section>
  );
}

/* ---------- Sección: vista previa de Tienda VANTS (mismo catálogo que /tienda) ---------- */
function Recarga() {
  return (
    <section className="wrap py-14 md:py-20 grid gap-6" data-testid="home-recarga">
      <div className="v5-shop-soon-hero" data-testid="home-tienda-banner">
        <div className="flex items-start gap-4 min-w-0">
          <span className="v5-shop-soon-mark" aria-hidden="true">
            <img src={pub(VANTS_LOGO_PNG)} alt="" width={28} height={28} style={{ width: 28, height: 28, objectFit: "contain" }} />
          </span>
          <div className="grid gap-1.5 min-w-0">
            <span className="v5-shop-soon-pill w-fit">
              <span className="v5-shop-soon-dot" aria-hidden="true" />
              <span>MUY PRONTO</span>
            </span>
            <h2 className="v5-soc-bento-title" style={{ fontSize: "1.35rem" }}>
              TIENDA OFICIAL VANTS · <span style={{ color: "var(--rojo)" }}>MUY PRONTO</span>
            </h2>
            <p className="text-sm muted max-w-2xl">
              Muy pronto podrás conseguir pases, recompensas, accesorios gaming y contenido exclusivo del ecosistema competitivo VANTS.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link href="/tienda" className="btn btn-rojo btn-sm" data-testid="home-tienda-cta">
            Ir a la tienda →
          </Link>
        </div>
      </div>

      <div className="v5-shop-grid" data-testid="home-tienda-grid">
        {CATALOGO_VANTS.map((item) => (
          <Link
            key={item.id}
            href="/tienda"
            className="v5-shop-card is-soon"
            data-testid={"home-tienda-item-" + item.id}
          >
            <div
              className="v5-shop-thumb v5-shop-thumb-brand"
              style={{ background: `radial-gradient(220px 130px at 50% 48%, ${item.glow}, #0a0a10 74%)` }}
            >
              <img
                src={pub(VANTS_LOGO_PNG)}
                alt={`VANTS · ${item.nombre}`}
                className="v5-shop-brand-logo"
                loading="lazy"
              />
              <span className="v5-shop-badge" style={{ background: item.badgeColor }}>
                ★ {item.badge}
              </span>
            </div>
            <div className="v5-shop-card-body">
              <h3 className="font-bold text-base text-white leading-tight">{item.nombre}</h3>
              <p className="text-xs muted line-clamp-2">{item.subtitulo}</p>
              <div className="v5-shop-card-foot">
                <span className="flex items-center gap-1.5 text-sm font-bold text-white">
                  <img src={pub(VANTS_LOGO_PNG)} alt="" width={18} height={18} style={{ width: 18, height: 18, objectFit: "contain" }} />
                  <span>{item.precio}</span>
                </span>
                <span className="v5-shop-soon-btn" aria-label={`${item.nombre} disponible muy pronto`}>
                  {item.cta}
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* ---------- Sección: nos respaldan ---------- */
function Respaldan() {
  return (
    <section className="wrap py-14 md:py-16" data-testid="home-respaldan">
      <div className="grid justify-items-center gap-2 mb-8">
        <span className="a5-ceja">Nos respaldan</span>
      </div>
      <div className="v5-pat-brands">
        {MARCAS_VANTS.map((p) => (
          <Link
            key={p.nombre}
            href="/patrocinadores"
            className="v5-pat-brand-card"
            style={{ "--c": p.color } as CSSProperties}
            data-testid={"marca-" + p.nombre.toLowerCase().replace(/\s+/g, "-")}
          >
            <img
              src={pub(p.logo)}
              alt={p.nombre}
              width={44}
              height={44}
              className={"v5-pat-brand-logo" + (p.redondeado ? " rounded-xl" : "")}
              loading="lazy"
            />
            <div className="grid gap-0.5">
              <div className="font-bold text-sm text-white">{p.nombre}</div>
              <div className="text-[11px] muted">{p.rol}</div>
            </div>
          </Link>
        ))}
      </div>
      <div className="flex justify-center mt-6">
        <Link href="/patrocinadores" className="a5-marca-slot dash">¿Tu marca aquí? →</Link>
      </div>
    </section>
  );
}

/* ---------- Sección final ---------- */
function Final() {
  return (
    <section className="wrap py-14 md:py-20" data-testid="home-final">
      <div className="grid justify-items-center gap-5 text-center">
        <span className="a5-ceja">Únete al circuito</span>
        <h2 className="a5-titulo-seccion">Tu próximo <span className="roja">trofeo</span> empieza aquí</h2>
        <p className="muted" style={{ maxWidth: "62ch" }}>Cuenta gratis, perfil de jugador, equipo y torneos en minutos. La casa competitiva hecha en Venezuela para Latinoamérica.</p>
        <div className="a5-ctas mt-2">
          <Link href="/registro" className="btn btn-rojo">Crear cuenta gratis</Link>
          <Link href="/torneos" className="btn">Ver torneos</Link>
        </div>
      </div>
    </section>
  );
}

/* ---------- Franja: juego limpio · VANTS Shield ---------- */
// Los anti-cheats que VANTS Shield detecta de verdad (apps/desktop/shieldHeartbeat.js en VANTS-desktop).
const ANTICHEATS = ["Vanguard", "FACEIT", "EAC", "BattlEye"];

function Shield() {
  return (
    <section className="a5-shield" data-testid="home-shield">
      <div className="wrap a5-shield-in">
        <div className="a5-shield-main">
          <span className="a5-shield-ico" aria-hidden>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l8 3v6c0 4.6-3.4 7.7-8 9-4.6-1.3-8-4.4-8-9V6z" /><path d="M9 12l2 2 4-4" /></svg>
          </span>
          <div>
            <h2 className="a5-shield-t">Juego limpio · VANTS Shield</h2>
            <p className="a5-shield-s">Revisa tus anti-cheats oficiales antes de cada torneo y genera el comprobante de check-in.</p>
          </div>
        </div>
        <ul className="a5-shield-anti" aria-label="Anti-cheats que detecta">
          {ANTICHEATS.map((a) => <li key={a} className="a5-shield-chip">{a}</li>)}
        </ul>
        {/* A /apps: allí está la descarga real (con SHA-256) y su primera sección es la de PC. */}
        <Link href="/clipper" className="btn btn-sm a5-shield-cta">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M3 5.5 10.5 4.4v7.1H3zm0 13 7.5 1.1v-7H3zm8.4 1.2L21 21v-8.4h-9.6zm0-15.4v7.2H21V3z" /></svg>
          Descargar VANTS PC
        </Link>
      </div>
    </section>
  );
}

/* ---------- Hero y cifras (invitado) ---------- */
function HeroInvitado({ equipos, jugadores, torneos, cargando, directos }: { equipos: number; jugadores: number; torneos: number; cargando: boolean; directos: number }) {
  const cifras: [number, string, boolean][] = [
    [jugadores, "Jugadores", cargando],
    [equipos, "Equipos", cargando],
    [torneos, "Torneos activos", false],
    [directos, "En directo ahora", false],
  ];
  return (
    <section className="a5-hero" data-testid="home-hero">
      <div className="wrap a5-hero-grid py-16 md:py-24">
        <div className="a5-hero-texto">
        <div className="a5-hero-envio reveal anim-1">
          <span className="a5-rotulo">Esports · Venezuela</span>
          {directos > 0 && <span className="chip-vivo"><span className="dot-live" aria-hidden /> {directos} en directo</span>}
        </div>
        <h1 className="a5-titular reveal anim-2" data-testid="home-titular">
          Compite. Conecta.
          <span className="roja">Domina.</span>
        </h1>
        <p className="lead reveal anim-3" style={{ maxWidth: "60ch" }}>
          Torneos con brackets en vivo, rankeds con temporada cada mes, equipos y ranking verificado. Todo desde Venezuela para Latinoamérica.
        </p>
        <div className="a5-ctas reveal anim-4">
          <Link href="/registro" className="btn btn-rojo" data-testid="hero-registro">Crear cuenta gratis</Link>
          <Link href="/torneos" className="btn" data-testid="hero-torneos">Ver torneos</Link>
        </div>
        <p className="a5-entrar reveal anim-5">¿Ya tienes cuenta? <Link href="/entrar">Entrar</Link></p>
        <div className="a5-stats mt-2 reveal anim-6" data-testid="home-cifras">
          {cifras.map(([n, l, c]) => (
            <div key={l} className="a5-stat">
              <span className="a5-stat-n">{c ? <span className="sk" style={{ width: 70, height: 26, display: "inline-block" }} /> : <Cifra n={n} />}</span>
              <span className="a5-stat-l">{l}</span>
            </div>
          ))}
        </div>
        </div>
        <div className="a5-mascota-caja reveal anim-3" data-testid="home-mascota">
          <span className="a5-mascota">
            <img src={pub("img/mascota.webp")} alt="Mascota de VANTS: un águila con la camiseta del equipo" width={832} height={1248} fetchPriority="high" />
          </span>
          <span className="a5-mascota-chip" aria-hidden>Únete al circuito</span>
        </div>
      </div>
    </section>
  );
}

/* ---------- Dashboard del jugador (autenticado) ---------- */
/** Mira de «Buscar ranked», como en el diseño (anillo, punto y marcas). */
function IconoMira({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth={5} strokeLinecap="round" aria-hidden>
      <circle cx="32" cy="32" r="18" />
      <circle cx="32" cy="32" r="5.5" fill="currentColor" stroke="none" />
      <path d="M32 4v12M32 48v12M4 32h12M48 32h12" />
    </svg>
  );
}

/** Rangos oficiales que se ven dentro de la tarjeta «Rangos» (como en el diseño). */
const RANGOS_TARJETA = ["RANGO BRONCE", "RANGO PLATA", "RANGO ORO", "RANGO DIAMANTE", "RANGO MAESTRO"];

type Accion = { t: string; s: string; href: string; arte: string; Icono?: (p: { size?: number }) => JSX.Element; rangos?: boolean };
const ACCIONES: Accion[] = [
  { t: "Buscar ranked", s: "Encuentra partidas competitivas", href: "/rankeds", arte: "img/panel/accion-mecha-1.webp", Icono: IconoMira },
  { t: "Torneos", s: "Participa en eventos globales", href: "/torneos", arte: "img/panel/accion-mecha-2.webp", Icono: ({ size }) => <Trophy size={size} strokeWidth={1.6} fill="currentColor" /> },
  { t: "Rangos", s: "Ver todos", href: "/rankeds", arte: "img/panel/accion-mecha-3.webp", rangos: true },
  { t: "Buscar equipo", s: "Forma tu squad", href: "/comunidad/lfg", arte: "img/panel/accion-mecha-3.webp", Icono: ({ size }) => <Users size={size} strokeWidth={1.6} fill="currentColor" /> },
];

function TarjetaAccion({ a, k }: { a: Accion; k: number }) {
  return (
    <Link href={a.href} className={"pv-accion2 pv-a-c" + (k + 1)} data-testid={"home-accion-" + (k + 1)}>
      <img className="pv-accion2-arte" src={pub(a.arte)} alt="" aria-hidden loading="lazy" />
      <span className="pv-accion2-vis" aria-hidden>
        {a.rangos ? (
          <span className="pv-accion2-rangos">
            <img className="pv-accion2-cresta" src={pub("img/panel/rangos-cresta.webp")} alt="" />
            <span className="pv-accion2-emblemas">
              {RANGOS_TARJETA.map((code) => {
                const r = RANGOS.find((x) => x.code === code);
                return (
                  <span key={code} className="pv-accion2-emb">
                    <EmblemaRango code={code} size={50} />
                    <small>{r?.nombre}</small>
                  </span>
                );
              })}
            </span>
          </span>
        ) : (
          a.Icono && <span className="pv-accion2-ico"><a.Icono size={64} /></span>
        )}
      </span>
      <span className="pv-accion2-t">{a.t}</span>
      <span className="pv-accion2-s">{a.s}</span>
      <span className="pv-accion2-flecha" aria-hidden><ArrowRight size={20} /></span>
    </Link>
  );
}

function CifraTile({ c, etiqueta, Icono, tono, extra }: { c: Cifra; etiqueta: string; Icono: typeof Trophy; tono: string; extra?: string }) {
  return (
    <div className={"pv-cifra pv-tono-" + tono}>
      <span className="pv-cifra-ico" aria-hidden><Icono size={20} strokeWidth={2.2} /></span>
      <span className="pv-cifra-num num">{c.cargando ? "…" : cifraCorta(c.valor)}</span>
      <span className="pv-cifra-lbl">{etiqueta}</span>
      {extra && <span className="pv-cifra-extra">{extra}</span>}
    </div>
  );
}

/** Cifras reales del circuito: jugadores, torneos, equipos y canales en directo. */
function EstadisticasGlobales() {
  const c = useCifrasGlobales();
  return (
    <div className="pv-card pv-a-stats" data-testid="home-estadisticas">
      <h2 className="pv-card-t"><span className="pv-barras" aria-hidden><i /><i /><i /></span>Estadísticas globales</h2>
      <div className="pv-cifras">
        <CifraTile c={c.jugadores} etiqueta="Jugadores" Icono={Gamepad2} tono="rojo" />
        <CifraTile c={c.torneos} etiqueta="Torneos" Icono={Trophy} tono="oro" />
        <CifraTile c={c.equipos} etiqueta="Equipos" Icono={Users} tono="azul" />
        <CifraTile c={c.enDirecto} etiqueta="En directo" Icono={Radio} tono="verde" extra="Twitch y Kick" />
      </div>
    </div>
  );
}

/** Asistente VANTS IA dentro del panel: la pregunta se abre en el chat flotante (Gemini). */
function PanelIA({ nick }: { nick: string }) {
  const [texto, setTexto] = useState("");
  const chips: { t: string; Icono: typeof Trophy; accion: () => void }[] = [
    { t: "Crear torneo", Icono: Trophy, accion: () => abrirAsistente("¿Cómo creo mi torneo y lo transmito?") },
    { t: "Analizar stats", Icono: Gamepad2, accion: () => abrirAsistente("Analiza mis estadísticas y dime en qué mejorar") },
    { t: "Gestionar equipo", Icono: Users, accion: () => abrirAsistente("¿Cómo creo o gestiono mi equipo?") },
    { t: "Ayuda", Icono: Crosshair, accion: () => abrirAsistente() },
  ];
  return (
    <div className="pv-card pv-ia pv-a-ia" data-testid="home-ia">
      <div className="pv-ia-cab">
        <img src={pub(VANTS_LOGO_PNG)} alt="" aria-hidden width={34} height={34} />
        <div><div className="pv-ia-nombre">VANTS IA</div><div className="pv-ia-sub">Tu asistente inteligente</div></div>
      </div>
      <div className="pv-ia-chat">
        <div className="pv-ia-burbuja">Hola, {nick} 👋<br />¿En qué te ayudo hoy?</div>
      </div>
      <form className="pv-ia-form" onSubmit={(e) => { e.preventDefault(); abrirAsistente(texto); setTexto(""); }}>
        <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Pregunta algo o busca un torneo…" aria-label="Pregunta a VANTS IA" maxLength={500} />
        <button type="submit" aria-label="Enviar a VANTS IA"><Send size={16} /></button>
      </form>
      <div className="pv-ia-chips">
        {chips.map(({ t, Icono, accion }) => (
          <button key={t} type="button" onClick={accion}><Icono size={13} aria-hidden /> {t}</button>
        ))}
      </div>
    </div>
  );
}

/** Los rangos VANTS con su emblema; el del jugador, destacado. */
function RangosCompetitivos() {
  const { estado } = useRangoVants();
  return (
    <div className="pv-card pv-a-rangos" data-testid="home-rangos">
      <div className="pv-card-cab">
        <h2 className="pv-card-t"><Trophy size={15} aria-hidden /> Rangos competitivos</h2>
        <Link href="/rankeds" className="pv-ver">Ver todos <ArrowRight size={13} aria-hidden /></Link>
      </div>
      <div className="pv-rangos">
        {RANGOS.map((r) => (
          <Link key={r.code} href="/rankeds" className={"pv-rango" + (estado?.actual.code === r.code ? " actual" : "")} title={r.lema}>
            <EmblemaRango code={r.code} size={44} />
            <span>{r.nombre}</span>
          </Link>
        ))}
      </div>
      {estado && (
        <div className="pv-mi-rango">
          <span>Tu rango: <b style={{ color: estado.actual.color }}>{estado.actual.nombre}</b></span>
          <span className="pv-barra" aria-hidden><i style={{ width: Math.round(estado.progreso * 100) + "%", background: estado.actual.color }} /></span>
          <span className="num">{estado.siguiente ? Math.round(estado.progreso * 100) + "% a " + estado.siguiente.nombre : "Rango máximo"}</span>
        </div>
      )}
    </div>
  );
}

const ESTADO_TORNEO: Record<string, string> = { live: "En vivo", ongoing: "En vivo", upcoming: "Próximo", open: "Inscripciones", finished: "Finalizado" };

/** Torneos del circuito (los dos primeros de /api/tournaments). */
function TorneosDestacados() {
  const q = useApi<{ data?: { items?: Tournament[] } }>("/api/tournaments");
  const items = (q.data?.data?.items || []).slice(0, 2) as any[];
  return (
    <div className="pv-card pv-a-torneos" data-testid="home-torneos-destacados">
      <div className="pv-card-cab">
        <h2 className="pv-card-t"><Trophy size={15} aria-hidden /> Torneos destacados</h2>
        <Link href="/torneos" className="pv-ver">Ver todos <ArrowRight size={13} aria-hidden /></Link>
      </div>
      <div className="pv-torneos">
        {q.isLoading && <div className="pv-vacio">Cargando torneos…</div>}
        {!q.isLoading && !items.length && <div className="pv-vacio">Inscripciones de la Temporada S4 próximamente.</div>}
        {items.map((t) => {
          const vivo = t.estado === "live" || t.estado === "ongoing";
          return (
            <Link key={t.slug} href={"/torneos/" + t.slug} className="pv-torneo">
              <span className="pv-torneo-art" aria-hidden>
                <img src={pub(t.logo_url || "img/home-trofeo.webp")} alt="" loading="lazy" />
                <b>VANTS</b>
              </span>
              <span className="pv-torneo-info">
                <span className={"pv-chip" + (vivo ? " vivo" : "")}>{ESTADO_TORNEO[t.estado] || t.estado}</span>
                <span className="pv-torneo-n">{t.nombre}</span>
                <span className="pv-torneo-m">{[t.game?.nombre, t.formato, t.max_teams ? t.max_teams + " equipos" : null].filter(Boolean).join(" · ")}</span>
              </span>
              <span className="pv-torneo-cta">{vivo ? "Ver directo" : "Ver torneo"}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function Dashboard() {
  const { user } = useAuth();
  const nick = (user?.nickname || "Jugador").toUpperCase();

  const banners: Slide[] = [
    { cta: "Crea tu torneo y transmítelo", texto: "Brackets automáticos, resultados en vivo y calendario de tu equipo.", href: "/torneos/crear" },
    { cta: "Sube de rango", texto: "Juega, suma XP y escala de Recluta a Leyenda VANTS en la escalera.", href: "/rankeds" },
    { cta: "Descarga VANTS PC + Clipper", texto: "Instant Replay en GPU y subida directa a YouTube.", href: "/clipper" },
  ];

  return (
    <section className="wrap py-8 md:py-10" data-testid="home-dash">
      <div className="pv-grid">
        <div className="pv-a-hero"><HeroSaludo nick={nick} slides={banners} /></div>
        <EstadisticasGlobales />
        {ACCIONES.map((a, k) => (
          <TarjetaAccion key={a.t} a={a} k={k} />
        ))}
        <PanelIA nick={user?.nickname || "jugador"} />
        <RangosCompetitivos />
        <TorneosDestacados />
      </div>
    </section>
  );
}

export default function Home() {
  const { status } = useAuth();
  const autenticado = status === "autenticado";

  const teams = useApi<{ data: { length: number } }>("/api/teams");
  const jugadores = useApi<{ jugadores: unknown[] }>("/int/jugadores");
  const enCurso = useApi<{ data: { items: Pick<Tournament, "game" | "is_demo">[] } }>("/api/tournaments?estado=ongoing&pag=1&porPagina=50");
  const proximos = useApi<{ data: { items: Pick<Tournament, "game" | "is_demo">[] } }>("/api/tournaments?estado=upcoming&pag=1&porPagina=50");
  const { liveCount } = useDirectosLive();

  const nEquipos = teams.data?.data?.length ?? 0;
  const nJugadores = jugadores.data?.jugadores?.length ?? 0;
  // Torneos activos por juego (en curso + próximos): la cifra del hero y el orden por popularidad del catálogo.
  const activos = useMemo(
    () => torneosPorJuego(enCurso.data?.data?.items, proximos.data?.data?.items),
    [enCurso.data, proximos.data],
  );
  const nTorneos = useMemo(() => Object.values(activos).reduce((a, b) => a + b, 0), [activos]);

  const marquee = useMemo(
    () => ["COMPITE", "CONECTA", "DOMINA", "TORNEOS EN VIVO", "RANKEDS CADA MES", "EQUIPOS DEL CIRCUITO", "HECHO EN VENEZUELA"],
    [],
  );

  return (
    <>
      {autenticado ? <Dashboard /> : <HeroInvitado equipos={nEquipos} jugadores={nJugadores} torneos={nTorneos} cargando={teams.isLoading || jugadores.isLoading} directos={liveCount} />}
      <Shield />
      <Marquee items={marquee} />
      {autenticado ? null : <Pasos />}
      <Recarga />
      <Respaldan />
      {autenticado ? null : <Final />}
    </>
  );
}
