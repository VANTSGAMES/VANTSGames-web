import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { pub, type Tournament } from "@/lib/api";
import { useDirectosLive } from "@/components/DirectosLive";
import { compacto } from "@/lib/portada";
import { rangoDeXp } from "@/lib/rangos";
import { useAuth } from "@/lib/auth";
import { JUEGOS, ordenarJuegos, torneosPorJuego, type OrdenJuegos } from "@/lib/juegos";
import { MARCAS_VANTS } from "@/lib/marcas";

/* ============================================================
   Portada VANTS · v5 (estilo "arena de país")
   Sin sesión: hero centrado negro/rojo con cifras reales,
   cómo empezar en 3 pasos, recargas (pronto) y patrocinantes.
   Con sesión: panel "HOLA, {nick}" con accesos rápidos y
   banners giratorios, encima de las mismas secciones.
   En ambos: franja de juego limpio (VANTS Shield) y catálogo
   «Todos los juegos» ordenable.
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

/** Carrusel automático de banners: muestra `activo` cada 6 s (o manual con los puntos). */
function Banners({ slides }: { slides: { titulo: ReactNode; texto: string; href: string; img: string; cta: string; figura?: string }[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (sinMovimiento() || slides.length < 2) return;
    const t = setInterval(() => setI((v) => (v + 1) % slides.length), 6000);
    return () => clearInterval(t);
  }, [slides.length]);
  const s = slides[Math.min(i, slides.length - 1)];
  return (
    <div data-testid="home-banners">
      <div className="a5-banners">
        <Link href={s.href} className="a5-banner activo" key={i}>
          <div className={"a5-banner-in" + (s.figura ? " con-figura" : "")}>
            <img src={pub(s.img)} alt="" aria-hidden loading="lazy" />
            {s.figura && (
              <span className="a5-banner-figura" aria-hidden data-testid="banner-aguila">
                <img src={pub(s.figura)} alt="" loading="lazy" />
              </span>
            )}
            <span className="a5-rotulo">{s.cta}</span>
            <span className="a5-banner-t">{s.titulo}</span>
            <span className="small muted" style={{ maxWidth: "52ch" }}>{s.texto}</span>
          </div>
        </Link>
      </div>
      <div className="a5-dots mt-3" role="tablist" aria-label="Banners destacados">
        {slides.map((_, k) => (
          <button key={k} type="button" className={"a5-dot" + (k === i ? " activo" : "")} aria-label={`Banner ${k + 1}`} aria-selected={k === i} onClick={() => setI(k)} />
        ))}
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

/* ---------- Sección: recargas de juegos (pronto) ---------- */
const RECARGAS = [
  { slug: "freefire", n: "Free Fire" },
  { slug: "mlbb", n: "Mobile Legends" },
  { slug: "warzone", n: "Warzone" },
  { slug: "clashroyale", n: "Clash Royale" },
  { slug: "wildrift", n: "Wild Rift" },
  { slug: "valorant", n: "Valorant" },
];
function Recarga() {
  return (
    <section className="wrap py-14 md:py-20" data-testid="home-recarga">
      <div className="a5-recarga">
        <div className="a5-recarga-info">
          <span className="a5-ceja" style={{ justifyContent: "flex-start" }}>Tienda</span>
          <h2 className="a5-titulo-seccion" style={{ textAlign: "left" }}>Recarga <span className="roja">tus juegos</span></h2>
          <div className="a5-recarga-checks">
            <span className="a5-check">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6L9 17l-5-5" /></svg>
              Diamantes, UC, CP y más <span className="tag tag-aviso">Pronto</span>
            </span>
            <span className="a5-check">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6L9 17l-5-5" /></svg>
              Con tu cuenta VANTS, sin registros extra
            </span>
            <span className="a5-check">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6L9 17l-5-5" /></svg>
              Merch oficial mientras llega el catálogo
            </span>
          </div>
          <div>
            <Link href="/tienda" className="btn btn-rojo">Ir a la tienda</Link>
          </div>
        </div>
        <div className="a5-juegos">
          {RECARGAS.map((j) => (
            <Link key={j.slug} href="/tienda" className="a5-juego">
              <img src={pub(`img/juegos/${j.slug}.webp`)} alt={j.n} loading="lazy" />
              <span className="a5-juego-n">{j.n}</span>
            </Link>
          ))}
        </div>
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

/* ---------- Sección: todos los juegos (ordenable) ---------- */
const ORDENES: { v: OrdenJuegos; l: string }[] = [
  { v: "popularidad", l: "Popularidad" },
  { v: "nombre", l: "Nombre (A-Z)" },
  { v: "genero", l: "Género" },
];

function Catalogo({ activos }: { activos: Record<string, number> }) {
  const [orden, setOrden] = useState<OrdenJuegos>("popularidad");
  const lista = useMemo(() => ordenarJuegos(JUEGOS, orden, activos), [orden, activos]);
  return (
    <section className="wrap py-14 md:py-20" id="juegos" data-testid="home-juegos">
      <div className="a5-cat-barra">
        <div className="grid gap-2">
          <span className="a5-ceja" style={{ justifyContent: "flex-start" }}>Catálogo</span>
          <h2 className="a5-titulo-seccion" style={{ textAlign: "left" }}>Todos <span className="roja">los juegos</span></h2>
          <p className="small muted">{JUEGOS.length} juegos en el circuito. La popularidad se mide por torneos activos: en curso o con inscripción abierta.</p>
        </div>
        <label className="a5-ordenar">
          Ordenar por
          <select value={orden} onChange={(e) => setOrden(e.target.value as OrdenJuegos)} data-testid="home-juegos-orden">
            {ORDENES.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
          </select>
        </label>
      </div>
      {/* Sin key por orden: React reordena las mismas tarjetas en vez de remontar la lista (remontar la hacía parpadear). */}
      <ul className="a5-cat" data-testid="home-juegos-lista">
        {lista.map((j) => {
          const n = activos[j.slug] || 0;
          return (
            <li key={j.slug}>
              <Link href={`/juegos/${j.slug}`} className="a5-cat-enlace" data-juego={j.slug}>
                <span className="a5-portada">
                  <img src={pub(j.img || "")} alt="" loading="lazy" />
                  {n > 0 && <span className="a5-cat-activos"><i aria-hidden />{n} {n === 1 ? "torneo" : "torneos"}</span>}
                </span>
                <span className="a5-cat-n">{j.nombre}</span>
                <span className="a5-cat-g">{j.genero} · {j.plataforma}</span>
              </Link>
            </li>
          );
        })}
      </ul>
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
const TARJETAS = [
  { t: "Buscar ranked", s: "Sube en la escalera de rangos", href: "/rankeds", img: "img/juegos/valorant.webp" },
  { t: "Torneos", s: "Bracket en vivo y resultados", href: "/torneos", img: "img/juegos/cs2.webp" },
  { t: "Buscar equipo", s: "O raide un hueco en la sala", href: "/comunidad/lfg", img: "img/juegos/wildrift.webp" },
];

function Dashboard() {
  const { user } = useAuth();
  const nick = (user?.nickname || "Jugador").toUpperCase();
  const progreso = useApi<{ vants: { xp: number } }>("/int/progreso", { auth: true });
  const creditos = useApi<{ saldo: number; ilimitado?: boolean }>("/int/creditos", { auth: true });
  const xp = progreso.data?.vants?.xp ?? 0;
  const rango = xp > 0 ? rangoDeXp(xp).actual : null;
  const saldo = creditos.data?.saldo;

  const banners = [
    { titulo: <>Sube de <span className="roja">rango</span></>, texto: "Juega, suma XP y escala de Recluta a Leyenda VANTS en la escalera.", href: "/rankeds", img: "img/mascota.webp", figura: "img/mascota.webp", cta: "Rankeds" },
    { titulo: <>Crea tu <span className="roja">torneo</span> y transmítelo</>, texto: "Brackets automáticos, resultados en vivo y calendario de tu equipo.", href: "/torneos/crear", img: "img/setup.webp", cta: "Organiza" },
    { titulo: <>VANTS PC + <span className="roja">Clipper</span></>, texto: "Instant Replay en GPU y subida directa a YouTube.", href: "/apps", img: "img/juegos/fortnite.webp", cta: "Descarga" },
  ];

  return (
    <section className="wrap py-10 md:py-14" data-testid="home-dash">
      <div className="a5-dash">
        <div>
          <div className="a5-fecha">{fechaHoy()}</div>
          <h1 className="a5-saludo">Hola, <span style={{ color: "var(--rojo)" }}>{nick}</span></h1>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            {rango && <span className="tag tag-rojo">{rango.nombre}</span>}
            {saldo != null && (
              <Link href="/perfil/creditos" className="tag" title="Créditos VANTS">
                {compacto(saldo)} créditos →
              </Link>
            )}
            <Link href="/perfil/membresia" className="tag">Mi plan</Link>
          </div>
        </div>

        <Banners slides={banners} />

        <div className="a5-dash-cards">
          {TARJETAS.map((c) => (
            <Link key={c.href} href={c.href} className="a5-card">
              <img src={pub(c.img)} alt="" aria-hidden loading="lazy" />
              <span className="a5-card-t">{c.t}</span>
              <span className="a5-card-s">{c.s}</span>
            </Link>
          ))}
          <Link href="/perfil/creditos" className="a5-card">
            <span className="a5-card-ico" aria-hidden>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="8" /><path d="M12 8v8M9.5 10.5h5M9.5 13.5h5" /></svg>
            </span>
            <span className="a5-card-t">Créditos</span>
            <span className="a5-card-s">{creditos.isLoading ? "Cargando…" : saldo != null ? `${compacto(saldo)} disponibles` : "Tu saldo y bono diario"}</span>
          </Link>
          <Link href="/perfil/membresia" className="a5-card">
            <span className="a5-card-ico" aria-hidden>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8l4 4 5-6 5 6 4-4-1.5 10h-15z" /></svg>
            </span>
            <span className="a5-card-t">Plan y pase</span>
            <span className="a5-card-s">Membresías y beneficios</span>
          </Link>
          <Link href="/apps" className="a5-card">
            <span className="a5-card-ico" aria-hidden>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>
            </span>
            <span className="a5-card-t">Instalar la app</span>
            <span className="a5-card-s">VANTS PC + Clipper y Android</span>
          </Link>
        </div>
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
      <Catalogo activos={activos} />
      {autenticado ? null : <Pasos />}
      <Recarga />
      <Respaldan />
      {autenticado ? null : <Final />}
    </>
  );
}
