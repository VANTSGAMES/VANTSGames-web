import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { pub, type Team } from "@/lib/api";
import { Section, Empty, Skel, ErrorBox } from "@/components/ui-vants";
import { TeamTile } from "@/components/domain";
import { JUEGOS } from "@/lib/juegos";
import { countGamesByPlatform, filterGamesByPlatform, type PlataformaFiltro } from "@/lib/discovery";

/* ---------- Hero: titular palabra por palabra sobre retícula + glow CSS ---------- */
function Hero() {
  const palabras: { t: string; rojo?: boolean }[] = [
    { t: "Compete." }, { t: "Connect." }, { t: "Dominate.", rojo: true },
  ];
  return (
    <section className="relative overflow-hidden border-b" style={{ borderColor: "var(--linea-suave)" }}>
      <div className="hero-fondo absolute inset-0" aria-hidden="true" />
      <div className="hero-glow" aria-hidden="true" />
      <div className="wrap relative py-20 md:py-28 lg:py-36">
        <div className="eyebrow mb-6 reveal anim-1">ESPORTS · HECHO EN VENEZUELA</div>
        <h1 className="d-hero">
          {palabras.map((p, i) => (
            <span key={p.t} className="palabra block" style={{ "--d": `${80 + i * 120}ms`, color: p.rojo ? "var(--rojo)" : undefined } as CSSProperties}>
              {p.t}
            </span>
          ))}
        </h1>
        <p className="lead mt-6 reveal anim-4">
          Una plataforma competitiva en Venezuela y Latinoamérica: sala de jugadores, equipos oficiales y rankings calculados en servidor. Inicia sesión para gestionar tus torneos, clips, planes y tienda desde tu perfil.
        </p>
        <div className="flex flex-wrap gap-3 mt-8 reveal anim-5">
          <Link href="/sala" className="btn btn-rojo" data-testid="hero-sala">Entrar a la sala</Link>
          <Link href="/ranked" className="btn" data-testid="hero-ranked">Ranked</Link>
          <Link href="/perfil" className="btn btn-ghost" data-testid="hero-perfil">Mi perfil</Link>
        </div>
      </div>
    </section>
  );
}

/* ---------- Marquee: cinta infinita con el manifiesto ---------- */
function Marquee() {
  const items = ["COMPETE", "CONNECT", "DOMINATE", "VALORANT", "CS2", "EQUIPOS DEL CIRCUITO", "RANKING EN SERVIDOR", "HECHO EN VENEZUELA"];
  const pista = (
    <>
      {items.map((t) => (
        <span key={t} className="flex items-center gap-6 pr-6 shrink-0">
          <span className="font-bold tracking-wider" style={{ fontFamily: "var(--f-display)", textTransform: "uppercase", fontSize: "0.95rem", color: "var(--gris-2)" }}>{t}</span>
          <span aria-hidden style={{ color: "var(--rojo)" }}>◆</span>
        </span>
      ))}
    </>
  );
  return (
    <div className="marquee border-b py-3 select-none" style={{ borderColor: "var(--linea-suave)", background: "var(--grafito-1)" }} aria-hidden="true">
      <div className="marquee-pista">
        <div className="flex shrink-0">{pista}</div>
        <div className="flex shrink-0">{pista}</div>
      </div>
    </div>
  );
}

/* ---------- Contador animado: cuenta desde 0 hasta `fin` al entrar en pantalla ---------- */
function useContador(fin: number, activo: boolean, ms = 1100) {
  const [n, setN] = useState(0);
  const raf = useRef<number | null>(null);
  useEffect(() => {
    if (!activo || fin <= 0) return;
    const t0 = performance.now();
    const paso = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setN(Math.round(fin * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf.current = requestAnimationFrame(paso);
    };
    raf.current = requestAnimationFrame(paso);
    return () => { if (raf.current) cancelAnimationFrame(raf.current); };
  }, [activo, fin, ms]);
  return n;
}

function Stat({ valor, sufijo, label, delay }: { valor: number; sufijo?: string; label: string; delay: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisible(true); io.disconnect(); } }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const n = useContador(valor, visible);
  return (
    <div ref={ref} className="contador-entrada p-6 text-center" style={{ "--d": delay } as CSSProperties}>
      <div className="d-1 num" style={{ color: "var(--blanco)" }}>{n.toLocaleString("es-VE")}{sufijo}</div>
      <div className="small muted mt-1" style={{ fontFamily: "var(--f-display)", textTransform: "uppercase", letterSpacing: "0.12em" }}>{label}</div>
    </div>
  );
}

function Stats({ equipos }: { equipos: number }) {
  return (
    <div className="grid-auto grid grid-cols-1 sm:grid-cols-3" data-testid="home-stats">
      <Stat valor={Math.max(equipos, 0)} label="Equipos registrados" delay="0ms" />
      <Stat valor={JUEGOS.length} label="Juegos competitivos" delay="80ms" />
      <Stat valor={1000} sufijo="+" label="Logros desbloqueables" delay="160ms" />
    </div>
  );
}

/* ---------- Cómo funciona: 3 pasos del embudo competitivo ---------- */
function ComoFunciona() {
  const pasos = [
    { n: "01", t: "Crea tu cuenta", d: "Regístrate gratis, configura tu nick y vincula FACEIT o Riot para que tus estadísticas cuenten." },
    { n: "02", t: "Arma tu equipo", d: "Crea tu equipo o únete con un código de invitación. Elige tu juego del circuito VANTS." },
    { n: "03", t: "Compite desde tu perfil", d: "Accede a tu perfil de jugador para gestionar torneos, clips, membresías y subir en el ranking." },
  ];
  return (
    <div className="grid gap-px md:grid-cols-3" style={{ background: "var(--linea-suave)", border: "1px solid var(--linea-suave)" }} data-testid="home-pasos">
      {pasos.map((p, i) => (
        <div key={p.n} className="reveal flotar p-6 md:p-8" style={{ "--d": `${i * 90}ms`, background: "var(--grafito-1)" } as CSSProperties}>
          <div className="num d-2" style={{ color: "var(--rojo)" }}>{p.n}</div>
          <div className="d-3 mt-3">{p.t}</div>
          <p className="muted small mt-2">{p.d}</p>
        </div>
      ))}
    </div>
  );
}

const PLATAFORMAS: PlataformaFiltro[] = ["Todas", "PC", "Consola", "Móvil"];

export default function Home() {
  const [plataforma, setPlataforma] = useState<PlataformaFiltro>("Todas");
  const juegosVisibles = useMemo(() => filterGamesByPlatform(JUEGOS, plataforma), [plataforma]);
  const conteoPlataformas = useMemo(() => countGamesByPlatform(JUEGOS), []);
  const teams = useApi<{ data: Team[] }>("/api/teams");

  const totalEquipos = teams.data?.data?.length ?? 0;

  return (
    <>
      <Hero />
      <Marquee />
      <div className="wrap pt-10">
        <Stats equipos={totalEquipos} />
      </div>

      <div className="wrap pt-14">
        <Section id="como-funciona" eyebrow="Cómo funciona" title={<>Del registro a la <span style={{ color: "var(--rojo)" }}>final</span></>} className="!px-0">
          <ComoFunciona />
        </Section>
      </div>

      <Section id="juegos" eyebrow="El circuito" title={<>Juegos de <span style={{ color: "var(--rojo)" }}>VANTS</span></>} more={{ to: "/sala", label: "Ver sala de jugadores" }}>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <p className="muted" style={{ maxWidth: "66ch" }}>Siete títulos competitivos entre PC, consola y móvil. VALORANT y CS2 cuentan con integración de estadísticas y logros en el circuito VANTS.</p>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar juegos por plataforma" data-testid="home-platform-filter">
            {PLATAFORMAS.map((plat) => (
              <button
                key={plat}
                type="button"
                className={"btn btn-sm " + (plataforma === plat ? "btn-rojo" : "btn-ghost")}
                aria-pressed={plataforma === plat}
                onClick={() => setPlataforma(plat)}
                data-testid={"platform-filter-" + plat.toLowerCase()}
              >
                {plat} <span className="num opacity-75">({conteoPlataformas[plat]})</span>
              </button>
            ))}
          </div>
        </div>
        <div className="grid-auto grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4" data-testid="home-juegos">
          {juegosVisibles.map((j, i) => (
            <Link
              key={j.slug}
              href="/sala"
              className="reveal panel juego-cover flotar relative block min-h-[220px]"
              style={{ "--d": `${Math.min(i * 40, 320)}ms` } as CSSProperties}
              data-testid={"home-juego-" + j.slug}
            >
              {j.img && <img src={pub(j.img)} alt={j.nombre} className="absolute inset-0 w-full h-full object-cover" style={{ opacity: 0.62 }} loading="lazy" />}
              <div className="absolute inset-0" style={{ background: "linear-gradient(0deg, rgba(10,10,11,.95) 8%, rgba(10,10,11,.25) 60%)" }} />
              <div className="relative h-full flex flex-col justify-end p-4">
                <div className="font-semibold leading-tight">{j.nombre}</div>
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <span className="tag">{j.plataforma}</span>
                  {j.integrado ? <span className="tag tag-rojo">Integrado</span> : null}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </Section>

      <Section id="equipos" eyebrow="Circuito" title="Equipos" more={{ to: "/equipos", label: "Todos los equipos" }}>
        {teams.isLoading ? <Skel /> : teams.error ? <ErrorBox error={teams.error} what="los equipos" /> : (teams.data?.data || []).length === 0 ? (
          <Empty code="equipos · 0" title="Aún no hay equipos registrados" text="Sé el primero: crea tu equipo e invita a tus compañeros con un código." action={<Link href="/equipos" className="link-arrow">Crear equipo →</Link>} />
        ) : (
          <div className="grid-auto grid sm:grid-cols-2 lg:grid-cols-4">
            {teams.data!.data.slice(0, 8).map((t) => <TeamTile key={t.slug} t={t} />)}
          </div>
        )}
      </Section>

      <Section id="ranked" eyebrow="Competición" title="VANTS Ranked" more={{ to: "/ranked", label: "Ir a Ranked" }}>
        <div className="grid gap-px md:grid-cols-[1.3fr_1fr]" style={{ background: "var(--linea-suave)", border: "1px solid var(--linea-suave)" }}>
          <div className="relative overflow-hidden" style={{ minHeight: 240, background: "var(--grafito-1)" }}>
            <img src={pub("img/setup.jpg")} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover" style={{ opacity: 0.5 }} loading="lazy" />
            <div className="relative p-6 md:p-8 h-full flex flex-col justify-end" style={{ background: "linear-gradient(0deg, rgba(10,10,11,.92), rgba(10,10,11,.1))" }}>
              <p className="d-2">Partidas y clasificación en VANTS Ranked</p>
              <p className="muted mt-2" style={{ maxWidth: "48ch" }}>Las posiciones se calculan en el servidor a partir de tu cuenta vinculada y partidas verificadas.</p>
            </div>
          </div>
          <div className="p-6 md:p-8" style={{ background: "var(--grafito-1)" }}>
            <Empty code="vants · ranked" title="Clasificación en vivo en Ranked" text="Consulta la tabla de posiciones por ELO de FACEIT y XP directamente dentro de la sección Ranked." action={<Link href="/ranked" className="link-arrow">Abrir Ranked <span aria-hidden>→</span></Link>} />
          </div>
        </div>
      </Section>
    </>
  );
}
