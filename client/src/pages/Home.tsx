import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { pub, assetUrl, type Team, type Tournament, type Match, type Paged } from "@/lib/api";
import { Section, Empty, Skel, ErrorBox } from "@/components/ui-vants";
import { TeamTile } from "@/components/domain";
import { JUEGOS } from "@/lib/juegos";
import { countGamesByPlatform, filterGamesByPlatform, type PlataformaFiltro } from "@/lib/discovery";
import { useDirectosLive } from "@/components/DirectosLive";
import { restante, proximoDestacado, itemsCinta, horaCorta, compacto } from "@/lib/portada";
import type { FilaFaceit, Evento } from "@/pages/Vants";

/* ============================================================
   Portada VANTS · Arena (v4)
   Centro de mando de esports con datos reales: cinta de resultados,
   hero cinematográfico con cuenta atrás, centro de partidos,
   podio del ranking, directos, juegos, equipos y llamada final.
   ============================================================ */

const sinMovimiento = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Contador que sube hasta `n` al aparecer en pantalla. */
function Cifra({ n, cargando }: { n: number; cargando?: boolean }) {
  // Arranca mostrando la cifra real (sin JS o fuera de pantalla nunca se queda en 0) y anima al aparecer.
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

/** Cuenta atrás que se actualiza cada segundo. */
function CuentaAtras({ hasta }: { hasta: string }) {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 1000); return () => clearInterval(t); }, []);
  const r = restante(hasta, ahora);
  if (r.terminado) return <div className="a4-cuenta"><span className="tag tag-rojo"><span className="dot-live" aria-hidden /> Empezando</span></div>;
  const celdas: [number, string][] = [[r.d, "días"], [r.h, "horas"], [r.m, "min"], [r.s, "seg"]];
  return (
    <div className="a4-cuenta" role="timer" aria-label={`Faltan ${r.d} días, ${r.h} horas y ${r.m} minutos`}>
      {celdas.map(([v, l]) => (
        <div key={l} className="a4-celda"><span className="num">{String(v).padStart(2, "0")}</span><small>{l}</small></div>
      ))}
    </div>
  );
}

/* ---------- Cinta de resultados (arriba del todo) ---------- */
function Cinta({ vivos, proximos }: { vivos: Match[]; proximos: Match[] }) {
  const { liveChannels } = useDirectosLive();
  const items = useMemo(() => itemsCinta(vivos, proximos, liveChannels), [vivos, proximos, liveChannels]);
  const lista = items.length ? items : [
    { k: "m1", texto: "Torneos semanales de VALORANT y CS2", vivo: false, href: "/torneos" },
    { k: "m2", texto: "Ranking verificado con FACEIT", vivo: false, href: "/ranked" },
    { k: "m3", texto: "VANTS PC + Clipper ya disponible", vivo: false, href: "/apps" },
    { k: "m4", texto: "Crea tu equipo e invita con un código", vivo: false, href: "/equipos" },
  ];
  const pista = lista.map((it) => (
    <Link key={it.k} href={it.href} className="a4-cinta-item">
      {it.vivo ? <span className="a4-vivo"><span className="dot-live" aria-hidden />EN VIVO</span> : <span className="a4-rombo" aria-hidden>◆</span>}
      <span>{it.texto}</span>
    </Link>
  ));
  return (
    <div className="a4-cinta" data-testid="home-cinta">
      <div className="a4-cinta-etiqueta">{items.some((i) => i.vivo) ? "Ahora" : "VANTS"}</div>
      <div className="marquee flex-1" aria-label="Actividad del circuito">
        <div className="marquee-pista"><div className="flex shrink-0">{pista}</div><div className="flex shrink-0" aria-hidden>{pista}</div></div>
      </div>
    </div>
  );
}

/* ---------- Hero cinematográfico ---------- */
function Hero({ destacado, cargando }: { destacado: ReturnType<typeof proximoDestacado>; cargando: boolean }) {
  const { liveCount } = useDirectosLive();
  const ref = useRef<HTMLElement>(null);
  // Luz que sigue al cursor (solo con ratón y sin "reducir movimiento").
  const mover = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || sinMovimiento() || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 100).toFixed(1) + "%");
    ref.current.style.setProperty("--my", ((e.clientY - r.top) / r.height * 100).toFixed(1) + "%");
  };
  const palabras = [{ t: "Compite." }, { t: "Conecta." }, { t: "Domina.", rojo: true }];
  return (
    <section ref={ref} className="a4-hero" onPointerMove={mover} data-testid="home-hero">
      <img className="a4-hero-img" src={pub("img/arena.jpg")} alt="" aria-hidden fetchPriority="high" />
      <div className="a4-hero-velo" aria-hidden />
      <div className="a4-hero-luz" aria-hidden />
      <div className="a4-hero-rejilla" aria-hidden />
      <div className="wrap relative grid gap-10 lg:grid-cols-[1.3fr_1fr] items-end py-14 md:py-20 lg:py-24">
        <div>
          <div className="flex flex-wrap gap-2 mb-6 reveal anim-1">
            <span className="chip-vivo">{liveCount > 0 ? <><span className="dot-live" aria-hidden /> {liveCount} en directo ahora</> : <>Esports competitivos · Latinoamérica</>}</span>
            <Link href="/apps" className="chip-vivo hover:text-white">Nuevo: VANTS PC + Clipper →</Link>
          </div>
          <h1 className="d-hero a4-titular">
            {palabras.map((p, i) => (
              <span key={p.t} className={"palabra block" + (p.rojo ? " texto-degradado" : "")} style={{ "--d": `${80 + i * 120}ms` } as CSSProperties}>{p.t}</span>
            ))}
          </h1>
          <p className="lead mt-6 reveal anim-4">Torneos con brackets en directo, ranking verificado con FACEIT, equipos, clips y streams. La casa competitiva de VALORANT, CS2 y más juegos en Latinoamérica.</p>
          <div className="flex flex-wrap gap-3 mt-8 reveal anim-5">
            <Link href="/torneos" className="btn btn-rojo a4-btn-grande" data-testid="hero-torneos">Competir ahora</Link>
            <Link href="/ranked" className="btn a4-btn-grande" data-testid="hero-ranked">Ver ranking</Link>
            <Link href="/sala" className="btn btn-ghost a4-btn-grande" data-testid="hero-sala">Sala de jugadores →</Link>
          </div>
        </div>

        <aside className="a4-proximo reveal anim-3" data-testid="home-proximo" aria-label="Próxima competición">
          <div className="flex items-center justify-between gap-3">
            <span className="eyebrow">{destacado?.tipo === "evento" ? "Próximo evento" : "Próximo torneo"}</span>
            {destacado?.juego && <span className="tag tag-rojo">{destacado.juego}</span>}
          </div>
          {cargando ? <div className="sk mt-4" style={{ height: 120, borderRadius: 10 }} /> : destacado ? (
            <>
              <div className="d-2 mt-3 a4-recorte">{destacado.titulo}</div>
              <div className="small muted mt-1">{horaCorta(destacado.empieza)}</div>
              <CuentaAtras hasta={destacado.empieza} />
              <div className="flex flex-wrap gap-2">
                {destacado.premio && <span className="tag tag-aviso">Premio {destacado.premio}</span>}
                {destacado.formato && <span className="tag">{destacado.formato}</span>}
                {destacado.plazas ? <span className="tag">{destacado.plazas} equipos</span> : null}
              </div>
              <Link href={destacado.href} className="btn btn-rojo w-full mt-4">{destacado.tipo === "torneo" ? "Inscribir a mi equipo" : "Ver evento"}</Link>
            </>
          ) : (
            <>
              <div className="d-2 mt-3">La próxima copa se anuncia pronto</div>
              <p className="small muted mt-2">Arma tu equipo ahora para entrar el primero cuando abran las inscripciones.</p>
              <Link href="/equipos" className="btn btn-rojo w-full mt-4">Crear mi equipo</Link>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}

/* ---------- Barra de cifras ---------- */
function Cifras({ equipos, jugadores, directos, torneos, cargando }: { equipos: number; jugadores: number; directos: number; torneos: number; cargando: boolean }) {
  const datos: [ReactNode, string][] = [
    [<Cifra n={jugadores} cargando={cargando} />, "Jugadores en la sala"],
    [<Cifra n={equipos} cargando={cargando} />, "Equipos del circuito"],
    [<Cifra n={torneos} cargando={cargando} />, "Torneos activos y próximos"],
    [<Cifra n={directos} />, "Directos ahora"],
  ];
  return (
    <div className="a4-cifras" data-testid="home-cifras">
      {datos.map(([v, l]) => <div key={l} className="a4-cifra"><div className="a4-cifra-n">{v}</div><div className="small muted">{l}</div></div>)}
    </div>
  );
}

/* ---------- Centro de partidos ---------- */
function TarjetaPartido({ m }: { m: Match }) {
  const vivo = m.estado === "live";
  const gana = m.score ? (m.score.a > m.score.b ? "a" : m.score.b > m.score.a ? "b" : null) : null;
  return (
    <Link href={m.tournament_slug ? "/torneos/" + m.tournament_slug : "/agenda"} className={"a4-partido" + (vivo ? " vivo" : "")}>
      <div className="flex items-center justify-between gap-2 small">
        <span className="muted truncate">{m.game?.nombre}{m.best_of ? ` · BO${m.best_of}` : ""}</span>
        {vivo ? <span className="a4-vivo"><span className="dot-live" aria-hidden />EN VIVO</span> : <span className="muted num">{m.empieza_at ? horaCorta(m.empieza_at) : "Por definir"}</span>}
      </div>
      <div className="a4-marcador">
        <span className={"truncate" + (gana === "b" ? " muted" : "")}>{m.equipos.a}</span>
        <span className="num a4-score">{m.score ? `${m.score.a} – ${m.score.b}` : "VS"}</span>
        <span className={"truncate text-right" + (gana === "a" ? " muted" : "")}>{m.equipos.b}</span>
      </div>
    </Link>
  );
}

function CentroPartidos({ vivos, proximos, cargando }: { vivos: Match[]; proximos: Match[]; cargando: boolean }) {
  const lista = [...vivos, ...proximos].filter((m) => !m.is_demo).slice(0, 6);
  return (
    <Section id="partidos" eyebrow="Centro de partidos" title={<>Partidos <span style={{ color: "var(--rojo)" }}>en juego</span></>} more={{ to: "/agenda", label: "Agenda completa" }}>
      {cargando ? <Skel /> : lista.length === 0 ? (
        <Empty code="partidos · 0" title="No hay partidos programados ahora mismo" text="Los partidos aparecen aquí en directo en cuanto se genera el bracket de un torneo." action={<Link href="/torneos" className="link-arrow">Ver torneos →</Link>} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="home-partidos">{lista.map((m, i) => <TarjetaPartido key={i} m={m} />)}</div>
      )}
    </Section>
  );
}

/* ---------- Podio del ranking ---------- */
function Avatar({ src, nick, size }: { src: string | null | undefined; nick: string; size: number }) {
  return src
    ? <img src={assetUrl(src) || src} alt="" width={size} height={size} loading="lazy" className="a4-avatar" style={{ width: size, height: size }} />
    : <span className="a4-avatar a4-iniciales" style={{ width: size, height: size }}>{nick.slice(0, 2).toUpperCase()}</span>;
}

function Podio() {
  const q = useApi<{ faceit: FilaFaceit[] }>("/int/ranking");
  const filas = (q.data?.faceit || []).slice(0, 8);
  const [p1, p2, p3] = filas;
  const orden = [p2, p1, p3].filter(Boolean) as FilaFaceit[];
  const href = (f: FilaFaceit) => (f.vants ? "/jugadores/" + f.vants : "/ranked");
  return (
    <Section id="ranking" eyebrow="VANTS Ranked" title={<>Los mejores del <span style={{ color: "var(--rojo)" }}>circuito</span></>} more={{ to: "/ranked", label: "Ranking completo" }}>
      {q.isLoading ? <Skel /> : q.error ? <ErrorBox error={q.error} what="el ranking" /> : filas.length === 0 ? (
        <Empty code="ranked · 0" title="El ranking se está calculando" text="Vincula tu cuenta de FACEIT en tu perfil para aparecer en la clasificación." action={<Link href="/perfil/cuentas" className="link-arrow">Vincular FACEIT →</Link>} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr] items-end" data-testid="home-podio">
          <div className="a4-podio">
            {orden.map((f) => (
              <Link key={f.pos} href={href(f)} className={"a4-escalon p" + f.pos}>
                <Avatar src={f.avatar} nick={f.nick} size={f.pos === 1 ? 84 : 64} />
                <div className="font-semibold truncate max-w-full">{f.nick}</div>
                <div className="num small muted">{f.elo ? f.elo.toLocaleString("es-VE") + " ELO" : "—"}</div>
                <div className="a4-peana"><span className="num">#{f.pos}</span></div>
              </Link>
            ))}
          </div>
          <ol className="panel overflow-hidden">
            {filas.slice(3).map((f) => (
              <li key={f.pos}><Link href={href(f)} className="row" style={{ gridTemplateColumns: "2.2rem 36px 1fr auto" }}>
                <span className="num muted">#{f.pos}</span>
                <Avatar src={f.avatar} nick={f.nick} size={36} />
                <span className="truncate font-semibold">{f.nick}{f.equipo ? <span className="muted small"> · {f.equipo.nombre}</span> : null}</span>
                <span className="num small">{f.elo ? f.elo.toLocaleString("es-VE") : "—"}{f.nivel ? <span className="tag ml-2">Nv {f.nivel}</span> : null}</span>
              </Link></li>
            ))}
          </ol>
        </div>
      )}
    </Section>
  );
}

/* ---------- En directo ---------- */
function EnDirecto() {
  const { liveChannels, isLoading } = useDirectosLive();
  const lista = liveChannels.slice(0, 4);
  return (
    <Section id="directo" eyebrow="Streams del circuito" title={<>En <span style={{ color: "var(--rojo)" }}>directo</span></>} more={{ to: "/en-vivo", label: "Todos los directos" }}>
      {isLoading ? <Skel /> : lista.length === 0 ? (
        <Empty code="directos · 0" title="Nadie del circuito está en directo ahora" text="Vincula tu canal de Twitch o Kick en tu perfil y apareces aquí automáticamente cuando emitas." action={<Link href="/perfil/cuentas" className="link-arrow">Vincular mi canal →</Link>} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="home-directos">
          {lista.map((c) => (
            <a key={c.key} href={c.url} target="_blank" rel="noopener noreferrer" className="a4-stream">
              <div className="a4-stream-mini">
                {c.miniatura ? <img src={c.miniatura} alt="" loading="lazy" /> : <div className="a4-stream-vacio" />}
                <span className="a4-vivo a4-sobre"><span className="dot-live" aria-hidden />EN VIVO</span>
                {c.espectadores != null && <span className="tag a4-sobre-der num">{compacto(c.espectadores)} 👁</span>}
              </div>
              <div className="p-3 flex items-center gap-3 min-w-0">
                <Avatar src={c.avatar} nick={c.nombre} size={34} />
                <div className="min-w-0"><div className="font-semibold truncate">{c.nombre}</div><div className="small muted truncate">{c.titulo || c.juego || c.plataforma}</div></div>
              </div>
            </a>
          ))}
        </div>
      )}
    </Section>
  );
}

/* ---------- Juegos ---------- */
const PLATAFORMAS: PlataformaFiltro[] = ["Todas", "PC", "Consola", "Móvil"];
function Juegos() {
  const [plataforma, setPlataforma] = useState<PlataformaFiltro>("Todas");
  const juegosVisibles = useMemo(() => filterGamesByPlatform(JUEGOS, plataforma), [plataforma]);
  const conteo = useMemo(() => countGamesByPlatform(JUEGOS), []);
  return (
    <Section id="juegos" eyebrow="El circuito" title={<>Elige tu <span style={{ color: "var(--rojo)" }}>juego</span></>} more={{ to: "/torneos", label: "Torneos por juego" }}>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <p className="muted" style={{ maxWidth: "62ch" }}>{JUEGOS.length} títulos competitivos entre PC, consola y móvil. VALORANT y CS2 con estadísticas, logros y ranking integrados.</p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar juegos por plataforma" data-testid="home-platform-filter">
          {PLATAFORMAS.map((plat) => (
            <button key={plat} type="button" className={"btn btn-sm " + (plataforma === plat ? "btn-rojo" : "btn-ghost")} aria-pressed={plataforma === plat} onClick={() => setPlataforma(plat)} data-testid={"platform-filter-" + plat.toLowerCase()}>
              {plat} <span className="num opacity-75">({conteo[plat]})</span>
            </button>
          ))}
        </div>
      </div>
      <div className="carril" data-testid="home-juegos">
        {juegosVisibles.map((j, i) => (
          <Link key={j.slug} href="/torneos" className="juego3 a4-juego reveal" style={{ "--d": `${Math.min(i * 40, 320)}ms` } as CSSProperties} data-testid={"home-juego-" + j.slug}>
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
  );
}

/* ---------- Qué ofrece VANTS ---------- */
function Bento() {
  const ico = (d: string) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
  return (
    <Section id="plataforma" eyebrow="Todo en un solo lugar" title={<>Más que una web de <span style={{ color: "var(--rojo)" }}>torneos</span></>}>
      <div className="bento" data-testid="home-bento">
        <Link href="/torneos" className="bento-card b-4" style={{ minHeight: 280 }}>
          <img src={pub("img/setup.jpg")} alt="" aria-hidden loading="lazy" />
          <div className="velo" />
          <div className="bento-icono">{ico("M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0z")}</div>
          <div className="d-2">Torneos con bracket en vivo</div>
          <p className="muted small" style={{ maxWidth: "52ch" }}>Inscripción de equipos, brackets automáticos, resultados en directo y calendario personal de tu equipo.</p>
        </Link>
        <Link href="/ranked" className="bento-card b-2">
          <div className="bento-icono frio">{ico("M3 17l6-6 4 4 8-8M14 7h7v7")}</div>
          <div className="d-3">Ranking verificado</div>
          <p className="muted small">ELO de FACEIT y XP de VANTS calculados en servidor.</p>
        </Link>
        <Link href="/apps" className="bento-card b-2">
          <div className="bento-icono">{ico("M5 3l14 9-14 9z")}</div>
          <div className="d-3">Clipper incluido</div>
          <p className="muted small">Instant Replay en GPU y subida directa a YouTube.</p>
        </Link>
        <Link href="/equipos" className="bento-card b-2">
          <div className="bento-icono frio">{ico("M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z")}</div>
          <div className="d-3">Equipos y fichajes</div>
          <p className="muted small">Crea tu equipo, invita con código o busca equipo en LFG.</p>
        </Link>
        <Link href="/comunidad" className="bento-card b-2">
          <div className="bento-icono">{ico("M16 11a4 4 0 10-8 0M4 21a8 8 0 0116 0")}</div>
          <div className="d-3">Comunidad viva</div>
          <p className="muted small">Foro, misiones, votaciones, eventos e insignias.</p>
        </Link>
      </div>
    </Section>
  );
}

/* ---------- Llamada final ---------- */
function Final() {
  return (
    <section className="wrap py-14 md:py-20">
      <div className="a4-final" data-testid="home-final">
        <div className="relative grid gap-6 md:grid-cols-[1.4fr_1fr] items-center">
          <div>
            <div className="eyebrow">Únete al circuito</div>
            <h2 className="d-1 mt-3">Tu próximo <span className="texto-degradado">trofeo</span> empieza aquí</h2>
            <p className="lead mt-4">Cuenta gratis, perfil de jugador, equipo y torneos en minutos. Lleva tus partidas al siguiente nivel con VANTS.</p>
          </div>
          <div className="grid gap-3">
            <Link href="/perfil" className="btn btn-rojo a4-btn-grande w-full">Crear cuenta gratis</Link>
            <Link href="/membresias" className="btn a4-btn-grande w-full">Ver membresías</Link>
            <Link href="/apps" className="link-arrow justify-center">Descargar apps VANTS →</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const teams = useApi<{ data: Team[] }>("/api/teams");
  const jugadores = useApi<{ jugadores: unknown[] }>("/int/jugadores");
  const prox = useApi<{ data: Paged<Tournament> }>("/api/tournaments?estado=upcoming&pag=1&porPagina=20");
  const enCurso = useApi<{ data: Paged<Tournament> }>("/api/tournaments?estado=ongoing&porPagina=12");
  const eventos = useApi<{ eventos: Evento[] }>("/int/eventos");
  const vivos = useApi<{ data: Paged<Match> }>("/api/matches?estado=live&porPagina=12", { refetchMs: 30_000 });
  const proximos = useApi<{ data: Paged<Match> }>("/api/matches?estado=upcoming&porPagina=12");
  const { liveCount } = useDirectosLive();

  const destacado = useMemo(() => proximoDestacado(prox.data?.data?.items, eventos.data?.eventos), [prox.data, eventos.data]);
  const mVivos = vivos.data?.data?.items || [];
  const mProx = proximos.data?.data?.items || [];
  const nTorneos = [...(prox.data?.data?.items || []), ...(enCurso.data?.data?.items || [])].filter((t) => !t.is_demo).length;

  return (
    <>
      <Cinta vivos={mVivos} proximos={mProx} />
      <Hero destacado={destacado} cargando={prox.isLoading && eventos.isLoading} />
      <div className="wrap a4-cifras-wrap">
        <Cifras equipos={teams.data?.data?.length ?? 0} jugadores={jugadores.data?.jugadores?.length ?? 0} directos={liveCount} torneos={nTorneos} cargando={teams.isLoading || jugadores.isLoading} />
      </div>
      <CentroPartidos vivos={mVivos} proximos={mProx} cargando={vivos.isLoading && proximos.isLoading} />
      <Podio />
      <EnDirecto />
      <Juegos />
      <Bento />
      <Section id="equipos" eyebrow="Circuito" title="Equipos" more={{ to: "/equipos", label: "Todos los equipos" }}>
        {teams.isLoading ? <Skel /> : teams.error ? <ErrorBox error={teams.error} what="los equipos" /> : (teams.data?.data || []).length === 0 ? (
          <Empty code="equipos · 0" title="Aún no hay equipos registrados" text="Sé el primero: crea tu equipo e invita a tus compañeros con un código." action={<Link href="/equipos" className="link-arrow">Crear equipo →</Link>} />
        ) : (
          <div className="grid-auto grid sm:grid-cols-2 lg:grid-cols-4">
            {teams.data!.data.slice(0, 8).map((t) => <TeamTile key={t.slug} t={t} />)}
          </div>
        )}
      </Section>
      <Final />
    </>
  );
}
