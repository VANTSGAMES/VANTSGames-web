import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { pub, type Paged, type Tournament } from "@/lib/api";
import { useDirectosLive } from "@/components/DirectosLive";
import type { LiveChannelItem } from "@/lib/liveStreams";
import { compacto } from "@/lib/portada";
import { useAuth } from "@/lib/auth";
import { PREVIA_SIN_LOGIN } from "@/lib/previa";
import { portadaJuego, etiquetaJuego } from "@/lib/juegos";
import { useCifrasGlobales } from "@/lib/panel";
import { AvatarImg, Skel } from "@/components/ui-vants";
import { Calendar, Eye, Gamepad2, Radio } from "lucide-react";
import { PortadaWeb } from "@/launcher/PortadaWeb";

/* ============================================================
   Portada VANTS · v6 («la plataforma definitiva»)
   Diseño nuevo del inicio según el mockup compartido por el staff
   (referencia GO2DEN), con la identidad VANTS: negro grafito,
   rojo #ff0d2e, bordes finos y tipografía Saira Condensed.
   Estructura: hero dividido (titular + cifras reales | mascota con
   formas rojas, trofeo y cuenta atrás real al próximo torneo),
   torneos destacados reales y fila de 3 columnas (¿cómo funciona?,
   jugadores top de la clasificación y directos en vivo).
   Con sesión: la portada de VANTS PC se queda igual.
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

/** Marquesina con el manifiesto y los juegos del circuito (con sesión). */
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

/* ---------- Cuenta atrás real hasta el próximo torneo ---------- */
function useCuentaAtras(iso: string | null) {
  const [resto, setResto] = useState<number | null>(null);
  useEffect(() => {
    if (!iso) { setResto(null); return; }
    const objetivo = new Date(iso).getTime();
    if (Number.isNaN(objetivo)) { setResto(null); return; }
    const calcular = () => setResto(Math.max(0, objetivo - Date.now()));
    calcular();
    const t = setInterval(calcular, 1000);
    return () => clearInterval(t);
  }, [iso]);
  return resto;
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Tarjeta del mockup «REGISTRATION OPEN»: aquí cuenta atrás real al starts_at del próximo torneo. */
function CuentaAtras({ iso }: { iso: string | null }) {
  const resto = useCuentaAtras(iso);
  const partes = resto == null
    ? null
    : { d: Math.floor(resto / 86_400_000), h: Math.floor(resto / 3_600_000) % 24, m: Math.floor(resto / 60_000) % 60, s: Math.floor(resto / 1000) % 60 };
  return (
    <div className="g6-cuenta" data-testid="home-cuenta">
      <span className="g6-cuenta-ceja">{partes ? "Inscripciones abiertas" : "Nuevos torneos pronto"}</span>
      {partes ? (
        <div className="g6-cuenta-cajas">
          {([["d", "Días"], ["h", "Hrs"], ["m", "Min"], ["s", "Seg"]] as const).map(([k, l]) => (
            <span key={k} className="g6-cuenta-caja">
              <b className="num">{k === "d" ? partes[k] : pad2(partes[k])}</b>
              <span>{l}</span>
            </span>
          ))}
        </div>
      ) : (
        <Link href="/torneos" className="g6-cuenta-link">Ver torneos →</Link>
      )}
    </div>
  );
}

/* ---------- Formato compartido ---------- */
const num = (v: number | null | undefined) => (v == null || Number.isNaN(v) ? "—" : v.toLocaleString("es-VE"));
const fechaCorta = (iso?: string | null) => {
  if (!iso) return "Por confirmar";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "Por confirmar" : d.toLocaleString("es-VE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
};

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

/* ---------- Hero del inicio (invitado) ---------- */
function HeroInvitado({ cifras, activos, cargandoTorneos, directos, proximoIso }: {
  cifras: ReturnType<typeof useCifrasGlobales>;
  activos: number;
  cargandoTorneos: boolean;
  directos: number;
  proximoIso: string | null;
}) {
  const filas: { valor: number | null; cargando: boolean; l: string; suma: boolean }[] = [
    { valor: cifras.jugadores.valor, cargando: cifras.jugadores.cargando, l: "Jugadores activos", suma: true },
    { valor: cifras.equipos.valor, cargando: cifras.equipos.cargando, l: "Equipos registrados", suma: true },
    { valor: activos, cargando: cargandoTorneos, l: "Torneos activos", suma: true },
    { valor: directos, cargando: false, l: "En directo ahora", suma: false },
  ];
  return (
    <section className="g6-hero" data-testid="home-hero">
      <div className="wrap g6-hero-grid">
        <div className="g6-hero-texto">
          <div className="g6-hero-envio reveal anim-1">
            <span className="chip-vivo">Esports · Venezuela y Latinoamérica</span>
            {directos > 0 && <span className="chip-vivo"><span className="dot-live" aria-hidden /> {directos} en directo</span>}
          </div>
          <h1 className="g6-h1 reveal anim-2" data-testid="home-titular">
            <span className="block">La plataforma definitiva</span>
            <span className="roja block">para competir en esports</span>
          </h1>
          <p className="lead reveal anim-3" style={{ maxWidth: "56ch" }}>
            Únete a los torneos del circuito, crea tu equipo, sube en la clasificación y compite en VALORANT, CS2, Fortnite y más.
          </p>
          <div className="g6-ctas reveal anim-4">
            <Link href="/registro" className="g6-cta g6-cta-rojo" data-testid="hero-registro">
              <strong>Jugar ahora</strong>
              <small>Regístrate gratis</small>
            </Link>
            <Link href="/torneos/crear" className="g6-cta g6-cta-sec">Crear torneo</Link>
          </div>
          <p className="g6-entrar reveal anim-5">¿Ya tienes cuenta? <Link href="/entrar">Entrar</Link></p>
          <div className="g6-stats reveal anim-6" data-testid="home-cifras">
            {filas.map((f) => (
              <div key={f.l} className="g6-stat">
                <b>
                  {f.cargando
                    ? <span className="sk" style={{ width: 64, height: 24, display: "inline-block" }} />
                    : <><Cifra n={f.valor ?? 0} />{(f.suma && (f.valor ?? 0) > 0) ? "+" : ""}</>}
                </b>
                <span>{f.l}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="g6-arte-col">
          <div className="g6-arte" data-testid="home-mascota">
            <span className="g6-forma g6-forma-suelo" aria-hidden />
            <span className="g6-forma g6-forma-a" aria-hidden />
            <span className="g6-forma g6-forma-b" aria-hidden />
            <span className="g6-forma g6-forma-c" aria-hidden />
            <span className="g6-slot g6-slot-izq">
              <img src={pub("img/hero/fortnite.webp")} alt="Personaje de Fortnite" width={302} height={1100} fetchPriority="high" />
            </span>
            <span className="g6-slot g6-slot-der">
              <img src={pub("img/hero/freefire.webp")} alt="Personaje de Free Fire" width={397} height={1100} fetchPriority="high" />
            </span>
            <span className="g6-slot g6-slot-centro">
              <img src={pub("img/hero/valorant.webp")} alt="Jett, personaje de VALORANT" width={378} height={1100} fetchPriority="high" />
            </span>
            <CuentaAtras iso={proximoIso} />
          </div>
          <div className="g6-chips" aria-label="Juegos del circuito">
            <span className="g6-pers-chip">Fortnite</span>
            <span className="g6-pers-chip">Valorant</span>
            <span className="g6-pers-chip">Free Fire</span>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Torneos destacados (datos reales de la API) ---------- */
function TarjetaTorneo({ t, vivo }: { t: Tournament; vivo: boolean }) {
  const premio = t.prize && t.prize.value > 0
    ? `${t.prize.currency} ${t.prize.value.toLocaleString("es-VE")}`
    : t.fee === 0 ? "Inscripción gratis" : null;
  const ico = t.logo_url || portadaJuego(t.game?.slug);
  return (
    <Link href="/torneos" className="g6-tar" data-testid="home-tarjeta-torneo">
      <div className="g6-tar-top">
        {ico
          ? <img className="g6-tar-ico" src={ico} alt="" width={52} height={52} loading="lazy" />
          : <span className="g6-tar-ico g6-tar-ico-vacio" aria-hidden><Gamepad2 size={22} /></span>}
        <div className="min-w-0">
          <h3 className="g6-tar-nombre">{t.nombre}</h3>
          <div className="g6-tags">
            <span className={"g6-tag" + (vivo ? " g6-tag-vivo" : "")}>
              {vivo && <span className="dot-live" aria-hidden />}
              {vivo ? "En curso" : "Próximo"}
            </span>
            {premio && <span className="g6-tag g6-tag-oro">{premio}</span>}
            <span className="g6-tag">{etiquetaJuego(t.game?.slug)}</span>
          </div>
        </div>
      </div>
      <div className="g6-tar-foot">
        <span className="g6-tar-fecha"><Calendar size={14} aria-hidden /> {fechaCorta(t.starts_at)}</span>
        <span className="g6-tar-btn">{vivo ? "Ver torneo" : "Inscribirme"}</span>
      </div>
    </Link>
  );
}

function TorneosDestacados({ enCurso, proximos, cargando }: { enCurso: Tournament[]; proximos: Tournament[]; cargando: boolean }) {
  const destacados = useMemo(() => {
    const limpio = (ts: Tournament[]) => ts.filter((t) => !t.is_demo);
    const prox = limpio(proximos).slice().sort((a, b) => (a.starts_at ?? "").localeCompare(b.starts_at ?? ""));
    return [
      ...limpio(enCurso).map((t) => ({ t, vivo: true })),
      ...prox.map((t) => ({ t, vivo: false })),
    ].slice(0, 3);
  }, [enCurso, proximos]);
  return (
    <section className="wrap g6-sec" data-testid="home-torneos">
      <div className="g6-sec-head">
        <h2 className="g6-h2">Torneos destacados</h2>
        <Link href="/torneos" className="g6-ver">Ver todo</Link>
      </div>
      <div className="g6-torneos">
        {cargando
          ? <Skel h={150} n={3} />
          : destacados.length === 0
            ? <div className="g6-vacio">No hay torneos activos ahora mismo. <Link href="/torneos">Ver torneos pasados</Link></div>
            : destacados.map(({ t, vivo }) => <TarjetaTorneo key={t.slug} t={t} vivo={vivo} />)}
      </div>
    </section>
  );
}

/* ---------- Fila de 3 columnas ---------- */
/** ¿Cómo funciona?: los 3 pasos para entrar al circuito. */
function ComoFunciona() {
  const pasos = [
    { t: "Crea tu cuenta", s: "Con Google o tu correo, en menos de un minuto." },
    { t: "Arma tu equipo", s: "Solo o con amigos: inscríbanse juntos en el circuito." },
    { t: "Compite y gana", s: "Rankeds cada mes y torneos con brackets en vivo." },
  ];
  return (
    <div className="g6-col" data-testid="home-pasos">
      <h2 className="g6-h2">¿Cómo funciona?</h2>
      <div className="g6-pasos">
        {pasos.map((p, i) => (
          <div key={p.t} className="g6-paso">
            <span className="g6-paso-num" aria-hidden>{i + 1}</span>
            <div className="min-w-0">
              <div className="d-3">{p.t}</div>
              <p className="small muted">{p.s}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

type FilaRanking = {
  pos: number; pid?: string | null; nick: string; vants?: string | null; avatar?: string | null;
  elo?: number | null; nivel?: number | null; xp?: number | null; fundador?: boolean | null;
};

/** Jugadores top: la clasificación real de /int/ranking (FACEIT CS2 y XP VANTS). */
function JugadoresTop() {
  const rk = useApi<{ faceit: FilaRanking[]; xp: FilaRanking[] }>("/int/ranking");
  const filas = useMemo(() => {
    const f = rk.data?.faceit ?? [];
    const x = rk.data?.xp ?? [];
    return (f.length > 0 ? f : x).slice(0, 6);
  }, [rk.data]);
  return (
    <div className="g6-col" data-testid="home-top">
      <div className="g6-sec-head" style={{ marginBottom: 0 }}>
        <h2 className="g6-h2">Jugadores top</h2>
        <Link href="/clasificacion" className="g6-ver">Ver clasificación</Link>
      </div>
      <div className="g6-top">
        {rk.isLoading
          ? <Skel h={44} n={6} />
          : filas.length === 0
            ? <div className="g6-vacio">La clasificación arranca con las primeras partidas del circuito.</div>
            : filas.map((j, i) => (
              <Link key={j.pid ?? j.nick} href={j.pid ? `/perfil/${j.pid}` : "/clasificacion"} className="g6-top-fila">
                <span className="g6-top-pos num" aria-hidden>{i + 1}</span>
                <AvatarImg src={j.avatar} name={j.vants || j.nick} size={34} shape="round" />
                <span className="g6-top-dato">
                  <strong className="g6-top-nombre">{j.vants || j.nick}</strong>
                  <span className="g6-top-sub">
                    {j.elo != null
                      ? `${num(j.elo)} ELO${j.nivel != null ? ` · Nivel ${j.nivel}` : ""}`
                      : j.xp != null
                        ? `${num(j.xp)} XP${j.fundador ? " · Fundador" : ""}`
                        : "Jugador VANTS"}
                  </span>
                </span>
              </Link>
            ))}
      </div>
    </div>
  );
}

/** Transmisiones en vivo de la comunidad (Twitch y Kick), las más vistas primero. */
function Directos({ canales, cargando }: { canales: LiveChannelItem[]; cargando: boolean }) {
  const top = useMemo(
    () => canales.slice().sort((a, b) => (b.espectadores ?? 0) - (a.espectadores ?? 0)).slice(0, 3),
    [canales],
  );
  return (
    <div className="g6-col" data-testid="home-directos">
      <div className="g6-sec-head" style={{ marginBottom: 0 }}>
        <h2 className="g6-h2">Transmisiones en vivo</h2>
        <Link href="/comunidad" className="g6-ver">Ver más</Link>
      </div>
      <div className="g6-directos">
        {cargando
          ? <Skel h={110} n={3} />
          : top.length === 0
            ? <div className="g6-vacio">Nadie está en directo ahora mismo. <Link href="/comunidad">Ver los canales de la comunidad</Link></div>
            : top.map((c) => (
              <a key={c.key} href={c.url} target="_blank" rel="noopener noreferrer" className="g6-dir-card">
                <span className="g6-dir-foto">
                  {c.miniatura
                    ? <img className="g6-dir-thumb" src={c.miniatura} alt="" loading="lazy" />
                    : <span className="g6-dir-thumb g6-dir-sin" aria-hidden><Radio size={22} /></span>}
                  <span className="g6-dir-live"><span className="dot-live" aria-hidden />DIRECTO</span>
                  <span className="g6-dir-plat" style={{ color: c.plataforma === "kick" ? "#53fc18" : "#a970ff" }}>
                    {c.plataforma === "kick" ? "Kick" : "Twitch"}
                  </span>
                </span>
                <span className="g6-dir-meta">
                  <strong className="g6-dir-nombre">{c.nombre}</strong>
                  <span className="g6-dir-titulo">{c.titulo || c.juego || "En directo"}</span>
                  <span className="g6-dir-viendo"><Eye size={13} aria-hidden /> {num(c.espectadores ?? 0)} viendo</span>
                </span>
              </a>
            ))}
      </div>
    </div>
  );
}

/* ---------- Inicio de invitado (el mockup completo) ---------- */
function Landing({ cifras, enCurso, proximos, cargandoTorneos, liveChannels, liveCount, directosCargando, proximoIso }: {
  cifras: ReturnType<typeof useCifrasGlobales>;
  enCurso: Tournament[];
  proximos: Tournament[];
  cargandoTorneos: boolean;
  liveChannels: LiveChannelItem[];
  liveCount: number;
  directosCargando: boolean;
  proximoIso: string | null;
}) {
  return (
    <>
      <HeroInvitado cifras={cifras} activos={enCurso.length + proximos.length} cargandoTorneos={cargandoTorneos} directos={liveCount} proximoIso={proximoIso} />
      <TorneosDestacados enCurso={enCurso} proximos={proximos} cargando={cargandoTorneos} />
      <section className="wrap g6-sec g6-tri">
        <ComoFunciona />
        <JugadoresTop />
        <Directos canales={liveChannels} cargando={directosCargando} />
      </section>
    </>
  );
}

/* ---------- Dashboard del jugador (autenticado) ---------- */
/** Inicio con sesión: la portada de VANTS PC con todas sus secciones. */
function Dashboard() {
  return <PortadaWeb />;
}

export default function Home() {
  const { status } = useAuth();
  const autenticado = status === "autenticado" || PREVIA_SIN_LOGIN;

  const cifras = useCifrasGlobales();
  const enCursoQ = useApi<{ data?: Paged<Tournament> }>("/api/tournaments?estado=ongoing&pag=1&porPagina=50");
  const proximosQ = useApi<{ data?: Paged<Tournament> }>("/api/tournaments?estado=upcoming&pag=1&porPagina=50");
  const { liveChannels, liveCount, isLoading: directosCargando } = useDirectosLive();

  const enCurso = useMemo(() => enCursoQ.data?.data?.items ?? [], [enCursoQ.data]);
  const proximos = useMemo(() => proximosQ.data?.data?.items ?? [], [proximosQ.data]);
  // Fecha real más cercana de los torneos próximos: alimenta la cuenta atrás del hero.
  const proximoIso = useMemo(() => {
    const fechas = proximos.filter((t) => !t.is_demo && t.starts_at).map((t) => t.starts_at as string).sort();
    return fechas[0] ?? null;
  }, [proximos]);

  const marquee = useMemo(
    () => ["COMPITE", "CONECTA", "DOMINA", "TORNEOS EN VIVO", "RANKEDS CADA MES", "EQUIPOS DEL CIRCUITO", "HECHO EN VENEZUELA"],
    [],
  );

  return (
    <>
      {autenticado
        ? <Dashboard />
        : <Landing cifras={cifras} enCurso={enCurso} proximos={proximos} cargandoTorneos={enCursoQ.isLoading || proximosQ.isLoading} liveChannels={liveChannels} liveCount={liveCount} directosCargando={directosCargando} proximoIso={proximoIso} />}
      <Shield />
      {autenticado ? <Marquee items={marquee} /> : null}
    </>
  );
}
