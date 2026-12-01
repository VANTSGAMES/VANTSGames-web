import { useMemo, useState, type CSSProperties } from "react";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { pub, type Team } from "@/lib/api";
import { Section, Empty, Skel, ErrorBox } from "@/components/ui-vants";
import { TeamTile } from "@/components/domain";
import { JUEGOS } from "@/lib/juegos";
import { countGamesByPlatform, filterGamesByPlatform, type PlataformaFiltro } from "@/lib/discovery";
import { useDirectosLive } from "@/components/DirectosLive";

/* ---------- Hero v3: titular + consola en vivo con datos reales ---------- */
function Hero({ equipos, cargandoEquipos }: { equipos: number; cargandoEquipos: boolean }) {
  const { liveCount } = useDirectosLive();
  const palabras: { t: string; rojo?: boolean }[] = [
    { t: "Compete." }, { t: "Connect." }, { t: "Dominate.", rojo: true },
  ];
  return (
    <section className="hero3">
      <div className="hero-fondo absolute inset-0" aria-hidden="true" />
      <div className="wrap relative py-16 md:py-24 lg:py-28 grid gap-12 lg:grid-cols-[1.25fr_1fr] items-center">
        <div>
          <div className="flex flex-wrap gap-2 mb-6 reveal anim-1">
            <span className="chip-vivo">{liveCount > 0 ? <><span className="dot-live" aria-hidden /> {liveCount} en directo ahora</> : <>Esports · Hecho en Venezuela</>}</span>
            <Link href="/apps" className="chip-vivo hover:text-white">Nuevo: VANTS PC + Clipper y app Android →</Link>
          </div>
          <h1 className="d-hero">
            {palabras.map((p, i) => (
              <span key={p.t} className={"palabra block" + (p.rojo ? " texto-degradado" : "")} style={{ "--d": `${80 + i * 120}ms` } as CSSProperties}>
                {p.t}
              </span>
            ))}
          </h1>
          <p className="lead mt-6 reveal anim-4">
            La plataforma competitiva de Latinoamérica: sala de jugadores, equipos, rankings calculados en servidor, torneos, clips y directos. Todo en un solo lugar.
          </p>
          <div className="flex flex-wrap gap-3 mt-8 reveal anim-5">
            <Link href="/sala" className="btn btn-rojo" data-testid="hero-sala">Entrar a la sala</Link>
            <Link href="/ranked" className="btn" data-testid="hero-ranked">Ver Ranked</Link>
            <Link href="/perfil" className="btn btn-ghost" data-testid="hero-perfil">Mi perfil →</Link>
          </div>
        </div>
        <div className="consola reveal anim-3" data-testid="home-consola">
          <div className="consola-barra"><i /><i /><i /><span className="small muted ml-2 num">vants.cc · en vivo</span></div>
          <div className="p-4 grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="kpi"><div className="num">{cargandoEquipos ? "—" : equipos.toLocaleString("es-VE")}</div><div className="small muted">Equipos</div></div>
              <div className="kpi"><div className="num">{JUEGOS.length}</div><div className="small muted">Juegos del circuito</div></div>
              <div className="kpi"><div className="num" style={{ color: liveCount > 0 ? "var(--rojo)" : undefined }}>{liveCount}</div><div className="small muted">Directos ahora</div></div>
              <div className="kpi"><div className="num">1000+</div><div className="small muted">Logros</div></div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {JUEGOS.map((j) => <span key={j.slug} className="tag">{j.label}</span>)}
            </div>
            <Link href="/comunidad" className="link-arrow">Ir a la comunidad <span aria-hidden>→</span></Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Bento: lo que ofrece VANTS ---------- */
function Bento() {
  const ico = (d: string) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
  return (
    <div className="bento" data-testid="home-bento">
      <Link href="/ranked" className="bento-card b-4" style={{ minHeight: 280 }}>
        <img src={pub("img/setup.jpg")} alt="" aria-hidden loading="lazy" />
        <div className="velo" />
        <div className="bento-icono">{ico("M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0z")}</div>
        <div className="d-2">VANTS Ranked</div>
        <p className="muted small" style={{ maxWidth: "52ch" }}>Clasificación verificada en servidor con ELO de FACEIT y XP de VANTS. Sin números inventados.</p>
      </Link>
      <Link href="/sala" className="bento-card b-2">
        <div className="bento-icono frio">{ico("M16 11a4 4 0 10-8 0M4 21a8 8 0 0116 0")}</div>
        <div className="d-3">Sala de jugadores</div>
        <p className="muted small">Perfiles públicos, estado en partida y fichas.</p>
      </Link>
      <Link href="/comunidad" className="bento-card b-2">
        <div className="bento-icono">{ico("M5 3l14 9-14 9z")}</div>
        <div className="d-3">Directos y clips</div>
        <p className="muted small">Twitch, Kick y los mejores clips del circuito.</p>
      </Link>
      <Link href="/equipos" className="bento-card b-2">
        <div className="bento-icono frio">{ico("M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z")}</div>
        <div className="d-3">Equipos</div>
        <p className="muted small">Crea tu equipo e invita con un código.</p>
      </Link>
      <Link href="/apps" className="bento-card b-2">
        <div className="bento-icono">{ico("M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z")}</div>
        <div className="d-3">Apps VANTS</div>
        <p className="muted small">VANTS PC con Clipper incluido y app para Android.</p>
      </Link>
    </div>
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
      <Hero equipos={totalEquipos} cargandoEquipos={teams.isLoading} />
      <Marquee />
      <div className="wrap pt-14">
        <Bento />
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
        <div className="carril" data-testid="home-juegos">
          {juegosVisibles.map((j, i) => (
            <Link key={j.slug} href="/sala" className="juego3 reveal" style={{ "--d": `${Math.min(i * 40, 320)}ms` } as CSSProperties} data-testid={"home-juego-" + j.slug}>
              {j.img && <img src={pub(j.img)} alt={j.nombre} loading="lazy" />}
              <div>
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

    </>
  );
}
