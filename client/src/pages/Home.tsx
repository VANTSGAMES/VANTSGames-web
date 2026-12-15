import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Crown,
  Eye,
  Film,
  Flame,
  Gamepad2,
  Play,
  Radio,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  User,
  Zap,
} from "lucide-react";
import { pub, type Paged, type Tournament } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { useAuth } from "@/lib/auth";
import { PREVIA_SIN_LOGIN } from "@/lib/previa";
import { useRangoVants } from "@/lib/panel";
import { JUEGOS } from "@/lib/juegos";
import {
  JUEGOS_PRINCIPALES_CIRCUITO,
  obtenerTemaJuego,
  resolverSlugJuego,
  type JuegoDestacadoSlug,
} from "@/lib/juegoArte";
import { AvatarImg } from "@/components/ui-vants";
import { TorneoCard } from "@/components/domain";
import { BanderaPais } from "@/components/BanderaPais";
import { useDirectosLive } from "@/components/DirectosLive";
import { buildEmbedUrl } from "@/lib/liveStreams";
import { ArcLightFondo } from "@/components/ArcLightFondo";
import { JuegoShaderFondo } from "@/components/JuegoShaderFondo";
import ImagePixelReveal, { type ImagePixelRevealHandle } from "@/components/effects/image-pixel-reveal";
import { normalizeCountryCode, DEFAULT_COUNTRY_CODE } from "@/lib/playerProfileMeta";
import type { FilaFaceit, FilaXp } from "./Vants";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/* ============================================================
   Inicio VANTS · Dual Mode (estilo FACEIT + VANTS)
   - SIN inicio de sesión: Landing pública de 5 secciones
     (Hero "Desafía a tu equipo" + 3 tarjetas, "Más que solo
      partidas", Tabla de clasificación jugadores/equipos,
      Catálogo multi-juego y CTA final).
   - CON inicio de sesión: Dashboard competitivo completo
     (Banner VANTS Pro, Hub 3 modos + Top 5 Rango, Feed 3 cols).
   ============================================================ */

interface TopRow {
  pos: number;
  pid: string | null;
  nick: string;
  avatar: string | null;
  pais: string;
  nivel: string;
  puntos: string;
}

interface ValoRankRow {
  pid: string;
  nick: string;
  avatar: string | null;
  tier: string | null;
  icono: string | null;
  region: string | null;
  tier_id: number;
}

interface EquipoFila {
  nombre: string;
  tag: string | null;
  juego: string | null;
  miembros: number;
  puntos: number;
}

const MODOS_PRINCIPALES = [
  {
    titulo: "Torneos",
    sub: "Circuito oficial",
    detalle: "Inscripción abierta",
    to: "/torneos",
    Icon: Trophy,
    testid: "home-card-torneos",
  },
  {
    titulo: "Ligas",
    sub: "Divisiones S4",
    detalle: "Ascensos semanales",
    to: "/ligas",
    Icon: Shield,
    testid: "home-card-ligas",
  },
  {
    titulo: "Copas",
    sub: "Comunidad LATAM",
    detalle: "Abiertas para todos",
    to: "/copas",
    Icon: Award,
    testid: "home-card-copas",
  },
] as const;

const JUEGOS_FORMATOS = ["valorant", "cs2", "fortnite", "fc27", "freefire", "lol"] as const;
const JUEGOS_CARRUSEL = ["valorant", "cs2", "fortnite", "fc27", "lol", "warzone", "freefire"] as const;

/* ============================================================
   1. PORTADA PÚBLICA SIN INICIO DE SESIÓN (5 secciones)
   ============================================================ */
function PortadaInvitado() {
  const { liveCount } = useDirectosLive();
  const rk = useApi<{ faceit: FilaFaceit[]; xp: FilaXp[] }>("/int/ranking", { refetchMs: 120_000 });
  const rv = useApi<{ jugadores: ValoRankRow[] }>("/int/valorant/ranking", { refetchMs: 120_000 });

  const [juegoFormato, setJuegoFormato] = useState<string>("valorant");
  const [juegoTabla, setJuegoTabla] = useState<"cs2" | "valorant">("cs2");
  const [modoTabla, setModoTabla] = useState<"jugadores" | "equipos">("jugadores");

  const topJugadores: TopRow[] = useMemo(() => {
    if (juegoTabla === "valorant") {
      const valo = (rv.data?.jugadores || []).slice(0, 6);
      if (valo.length > 0) {
        return valo.map((v, i) => ({
          pos: i + 1,
          pid: v.pid,
          nick: v.nick,
          avatar: v.avatar,
          pais: DEFAULT_COUNTRY_CODE,
          nivel: v.tier || "VALORANT",
          puntos: v.region ? v.region.toUpperCase() : "LATAM",
        }));
      }
    }
    const faceit = (rk.data?.faceit || []).slice(0, 6);
    if (faceit.length > 0) {
      return faceit.map((f, i) => ({
        pos: f.pos || i + 1,
        pid: f.pid || null,
        nick: f.vants || f.nick,
        avatar: f.avatar,
        pais: normalizeCountryCode(f.pais) || DEFAULT_COUNTRY_CODE,
        nivel: f.nivel != null ? `#${i + 1} · Nv. ${f.nivel}` : `#${i + 1}`,
        puntos: f.elo != null ? f.elo.toLocaleString("es-VE") : "—",
      }));
    }
    const xp = (rk.data?.xp || []).slice(0, 6);
    return xp.map((x, i) => ({
      pos: x.pos || i + 1,
      pid: x.pid || null,
      nick: x.nick,
      avatar: x.avatar || null,
      pais: DEFAULT_COUNTRY_CODE,
      nivel: x.fundador ? `#${i + 1} · Fundador` : `#${i + 1}`,
      puntos: `${x.xp.toLocaleString("es-VE")} XP`,
    }));
  }, [juegoTabla, rk.data, rv.data]);

  const topEquipos: EquipoFila[] = useMemo(() => {
    const mapa = new Map<string, EquipoFila>();
    for (const f of rk.data?.faceit || []) {
      if (!f.equipo) continue;
      const key = f.equipo.slug;
      const prev = mapa.get(key);
      if (prev) {
        prev.miembros += 1;
        prev.puntos += f.elo || 0;
      } else {
        mapa.set(key, {
          nombre: f.equipo.nombre,
          tag: f.equipo.tag,
          juego: f.equipo.juego,
          miembros: 1,
          puntos: f.elo || 0,
        });
      }
    }
    for (const x of rk.data?.xp || []) {
      if (!x.equipo) continue;
      const key = x.equipo.slug;
      if (!mapa.has(key)) {
        mapa.set(key, {
          nombre: x.equipo.nombre,
          tag: x.equipo.tag,
          juego: x.equipo.juego,
          miembros: 1,
          puntos: x.xp || 0,
        });
      }
    }
    return Array.from(mapa.values())
      .sort((a, b) => b.puntos - a.puntos)
      .slice(0, 6);
  }, [rk.data]);

  const destacado1 = topJugadores[0] || null;
  const destacado2 = topJugadores[1] || null;
  const postersFormatos = JUEGOS.filter((j) => (JUEGOS_FORMATOS as readonly string[]).includes(j.slug));
  const postersCarrusel = JUEGOS.filter((j) => (JUEGOS_CARRUSEL as readonly string[]).includes(j.slug));
  const posterCs2 = JUEGOS.find((j) => j.slug === "cs2");
  const posterVal = JUEGOS.find((j) => j.slug === "valorant");

  return (
    <div className="v6-page vg-guest" data-testid="home-v6">
      {/* 1. HERO CLARO DE ALTO CONTRASTE (estilo FACEIT guest) */}
      <section className="vg-hero" data-testid="home-hero">
        <div className="vg-hero-geo" aria-hidden="true" />
        <div className="vg-hero-inner">
          <div className="vg-hero-copy">
            <h1 className="vg-hero-h1" data-testid="home-titular">
              <span>DESAFÍA A</span>
              <span>
                TU <span className="vg-accent">EQUIPO</span>
              </span>
            </h1>
            <p className="vg-hero-lead">
              Los jugadores llegan a VANTS para competir al máximo nivel en Latinoamérica. Sube en rankings individuales o por equipo y demuestra hasta dónde puedes llegar sin techo.
            </p>
            <div className="vg-hero-cta-row">
              <Link href="/registro" className="vg-btn-solid" data-testid="hero-registro">
                <Swords size={15} aria-hidden />
                JUGAR AHORA
              </Link>
              <span className="vg-online-meta">
                <span className="vg-online-dot" aria-hidden />
                <strong>Circuito LATAM</strong>
                <span>
                  {liveCount > 0 ? `· ${liveCount} streams en vivo ahora` : "· Temporada 4 activa"}
                </span>
              </span>
            </div>
          </div>

          {/* 3 tarjetas escalonadas: Jugador #1 · Tú (elevada) · Jugador #2 */}
          <div className="vg-cards-trio" aria-label="Competidores destacados">
            <article className="vg-player-card vg-player-card-left">
              <div className="vg-player-ring" data-testid="home-mascota">
                <img
                  src={destacado1?.avatar || pub("img/mascota.webp")}
                  alt={destacado1?.nick || "Mascota oficial de VANTS"}
                  width={76}
                  height={76}
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="vg-player-name">
                <span>{destacado1?.nick || "VANTS Pro"}</span>
                <CheckCircle2 size={14} className="vg-verif" aria-hidden />
              </div>
              <small className="vg-player-sub">{destacado1?.puntos || "Temporada 4"}</small>
            </article>

            <Link href="/registro" className="vg-player-card vg-player-card-you">
              <div className="vg-you-avatar" aria-hidden>
                <User size={34} strokeWidth={1.8} />
              </div>
              <strong className="vg-you-label">Tú</strong>
              <small className="vg-you-sub">Crea tu cuenta</small>
            </Link>

            <article className="vg-player-card vg-player-card-right">
              <div className="vg-player-ring">
                <img
                  src={destacado2?.avatar || pub("img/home-trofeo.webp")}
                  alt={destacado2?.nick || "Campeón VANTS"}
                  width={76}
                  height={76}
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="vg-player-name">
                <span>{destacado2?.nick || "Top LATAM"}</span>
                <CheckCircle2 size={14} className="vg-verif" aria-hidden />
              </div>
              <small className="vg-player-sub">{destacado2?.puntos || "Circuito oficial"}</small>
            </article>
          </div>
        </div>
      </section>

      {/* 2. MÁS QUE SOLO PARTIDAS (grid 2x2 + fila de juegos) */}
      <section className="vg-sec vg-dark">
        <div className="vg-wrap">
          <div className="vg-sec-head">
            <h2 className="vg-h2">
              MÁS QUE SOLO
              <br />
              PARTIDAS.
            </h2>
            <p className="vg-sub">
              VANTS es el hogar de cada ambición competitiva, ofreciendo formatos oficiales en los juegos principales para cada tipo de jugador y escuadra.
            </p>
          </div>

          <div className="vg-posters-strip" role="group" aria-label="Juegos del circuito">
            {postersFormatos.map((g) => (
              <button
                key={g.slug}
                type="button"
                onClick={() => setJuegoFormato(g.slug)}
                className={"vg-poster-btn" + (juegoFormato === g.slug ? " on" : "")}
                aria-pressed={juegoFormato === g.slug}
                title={g.nombre}
              >
                {g.img ? <img src={pub(g.img)} alt={g.nombre} loading="lazy" /> : <span>{g.label}</span>}
              </button>
            ))}
          </div>

          <div className="vg-formats-grid">
            <article className="vg-format-card">
              <span className="vg-pill vg-pill-live">
                <span className="vg-online-dot" aria-hidden /> EN VIVO
              </span>
              <h3>Torneos Oficiales</h3>
              <p>
                Compite en solitario o con tu escuadra en brackets verificados de {JUEGOS.find((j) => j.slug === juegoFormato)?.label || "VALORANT"} con seguimiento en tiempo real.
              </p>
              <div className="vg-format-actions">
                <Link href="/registro" className="vg-btn-outline">JUGAR AHORA</Link>
              </div>
            </article>

            <article className="vg-format-card">
              <span className="vg-pill">TEMPORADA 4 · INSCRIPCIÓN ABIERTA</span>
              <h3>Ligas de Equipos</h3>
              <p>
                Demuestra hasta dónde puede llegar tu roster compitiendo en divisiones semanales contra escuadras de toda Latinoamérica.
              </p>
              <div className="vg-format-actions">
                <Link href="/registro" className="vg-btn-outline">BUSCAR EQUIPO</Link>
                <Link href="/entrar" className="vg-btn-outline">UNIRSE AHORA</Link>
              </div>
            </article>

            <article className="vg-format-card">
              <span className="vg-pill">CADA SEMANA</span>
              <h3>Copas Comunitarias</h3>
              <p>
                Compite con tu equipo en un calendario constante de copas abiertas para todos los rangos y acumula XP y recompensas.
              </p>
              <div className="vg-format-actions">
                <Link href="/copas" className="vg-btn-outline">DESCUBRIR COPAS</Link>
              </div>
            </article>

            <article className="vg-format-card">
              <span className="vg-pill">INSCRIPCIONES ABIERTAS</span>
              <h3>Clasificatorios Oficiales</h3>
              <p>
                Explora competiciones abiertas, suma puntos de temporada y construye tu historial competitivo verificado en VANTS.
              </p>
              <div className="vg-format-actions">
                <Link href="/registro" className="vg-btn-outline">REGISTRAR EQUIPO</Link>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 3. CLASIFICACIÓN PARA JUGADORES Y EQUIPOS */}
      <section className="vg-sec vg-dark">
        <div className="vg-wrap">
          <div className="vg-sec-head">
            <h2 className="vg-h2">
              CLASIFICACIÓN PARA
              <br />
              JUGADORES Y
              <br />
              EQUIPOS.
            </h2>
            <p className="vg-sub">
              Escala posiciones en VANTS como jugador individual o en equipo y comprueba tu lugar frente a los mejores competidores. ¿Aún sin escuadra? Forma equipo y entra a las ligas oficiales.
            </p>
          </div>

          <div className="vg-lb-controls">
            <div className="vg-lb-games">
              {posterCs2 && (
                <button
                  type="button"
                  onClick={() => setJuegoTabla("cs2")}
                  className={"vg-poster-btn" + (juegoTabla === "cs2" ? " on" : "")}
                  aria-pressed={juegoTabla === "cs2"}
                  title="Counter-Strike 2"
                >
                  {posterCs2.img ? <img src={pub(posterCs2.img)} alt="CS2" loading="lazy" /> : <span>CS2</span>}
                </button>
              )}
              {posterVal && (
                <button
                  type="button"
                  onClick={() => setJuegoTabla("valorant")}
                  className={"vg-poster-btn" + (juegoTabla === "valorant" ? " on" : "")}
                  aria-pressed={juegoTabla === "valorant"}
                  title="VALORANT"
                >
                  {posterVal.img ? <img src={pub(posterVal.img)} alt="VALORANT" loading="lazy" /> : <span>VAL</span>}
                </button>
              )}
            </div>

            <div className="vg-seg-toggle" role="tablist" aria-label="Tipo de tabla">
              <button
                type="button"
                role="tab"
                aria-selected={modoTabla === "jugadores"}
                className={modoTabla === "jugadores" ? "on" : undefined}
                onClick={() => setModoTabla("jugadores")}
              >
                Jugadores
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={modoTabla === "equipos"}
                className={modoTabla === "equipos" ? "on" : undefined}
                onClick={() => setModoTabla("equipos")}
              >
                Equipos
              </button>
            </div>
          </div>

          <div className="vg-lb-table" role="table" aria-label="Tabla competitiva VANTS">
            {modoTabla === "jugadores" ? (
              <>
                <div className="vg-lb-row vg-lb-head" role="row">
                  <span role="columnheader">Rango</span>
                  <span role="columnheader">Jugador</span>
                  <span role="columnheader">País</span>
                  <span role="columnheader">Nivel de habilidad</span>
                  <span role="columnheader" className="text-right">
                    {juegoTabla === "valorant" ? "Región" : "ELO / XP"}
                  </span>
                </div>
                {rk.isLoading && rv.isLoading ? (
                  <div className="vg-lb-empty">Cargando tabla en vivo…</div>
                ) : topJugadores.length === 0 ? (
                  <div className="vg-lb-empty">
                    Crea tu cuenta y vincula tu perfil competitivo para liderar la clasificación.
                  </div>
                ) : (
                  topJugadores.map((row) => {
                    const content = (
                      <>
                        <span className="vg-lb-pos num">{row.pos}</span>
                        <span className="vg-lb-user">
                          <AvatarImg src={row.avatar || undefined} name={row.nick} size={38} />
                          <span className="truncate font-bold">{row.nick}</span>
                          <CheckCircle2 size={14} className="vg-verif shrink-0" aria-hidden />
                        </span>
                        <span>
                          <BanderaPais code={row.pais} size={20} />
                        </span>
                        <span>
                          <span className={"vg-skill-pill pos-" + Math.min(row.pos, 4)}>{row.nivel}</span>
                        </span>
                        <span className="vg-lb-elo num">{row.puntos}</span>
                      </>
                    );
                    return row.pid ? (
                      <Link key={`${row.pos}-${row.nick}`} href={`/u/${row.pid}`} className="vg-lb-row vg-lb-item" role="row">
                        {content}
                      </Link>
                    ) : (
                      <div key={`${row.pos}-${row.nick}`} className="vg-lb-row vg-lb-item" role="row">
                        {content}
                      </div>
                    );
                  })
                )}
              </>
            ) : (
              <>
                <div className="vg-lb-row vg-lb-head" role="row">
                  <span role="columnheader">Rango</span>
                  <span role="columnheader">Equipo</span>
                  <span role="columnheader">Juego</span>
                  <span role="columnheader">Integrantes</span>
                  <span role="columnheader" className="text-right">Puntos</span>
                </div>
                {topEquipos.length === 0 ? (
                  <div className="vg-lb-empty">
                    Registra tu equipo en VANTS para aparecer en la clasificación oficial de escuadras.
                  </div>
                ) : (
                  topEquipos.map((eq, i) => (
                    <Link key={eq.nombre} href="/clasificacion" className="vg-lb-row vg-lb-item" role="row">
                      <span className="vg-lb-pos num">{i + 1}</span>
                      <span className="vg-lb-user">
                        <span className="vg-team-tag">{eq.tag || eq.nombre.slice(0, 3).toUpperCase()}</span>
                        <span className="truncate font-bold">{eq.nombre}</span>
                      </span>
                      <span className="text-xs uppercase text-white/65">{eq.juego || "Circuito"}</span>
                      <span>
                        <span className="vg-skill-pill pos-4">{eq.miembros} jugadores</span>
                      </span>
                      <span className="vg-lb-elo num">{eq.puntos.toLocaleString("es-VE")}</span>
                    </Link>
                  ))
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {/* 4. EL DEPORTE DEL GAMING ES MÁS GRANDE QUE UN SOLO TÍTULO */}
      <section className="vg-sec vg-dark vg-centered-sec">
        <div className="vg-wrap vg-centered-inner">
          <h2 className="vg-h2 vg-h2-center">
            EL DEPORTE DEL
            <br />
            GAMING ES MÁS GRANDE
            <br />
            QUE UN SOLO TÍTULO.
          </h2>
          <p className="vg-sub vg-sub-center">
            Cada título en VANTS tiene sus propios formatos y herramientas: compite en torneos oficiales, ligas por división y copas semanales. Construye tu perfil competitivo con estadísticas reales y sube de nivel en el circuito LATAM.
          </p>

          <div className="vg-carousel-strip" aria-label="Catálogo de títulos">
            {postersCarrusel.map((g) => (
              <Link key={g.slug} href="/copas" className="vg-carousel-card" title={g.nombre}>
                {g.img ? <img src={pub(g.img)} alt={g.nombre} loading="lazy" /> : <span>{g.label}</span>}
              </Link>
            ))}
          </div>

          <Link href="/registro" className="vg-btn-outline vg-btn-lg">
            EMPEZAR AHORA
          </Link>
        </div>
      </section>

      {/* 5. CTA FINAL: ¿LISTO PARA DESAFIAR TU JUEGO? */}
      <section className="vg-sec vg-dark vg-final-cta">
        <div className="vg-wrap vg-centered-inner">
          <h2 className="vg-final-h2">
            ¿LISTO PARA DESAFIAR
            <br />
            TU <span className="vg-accent">JUEGO</span>?
          </h2>
          <Link href="/registro" className="vg-btn-solid vg-btn-lg">
            JUGAR AHORA
          </Link>
        </div>
      </section>
    </div>
  );
}

/* ============================================================
   2. DASHBOARD COMPETITIVO CON SESIÓN INICIADA
      - Selector de circuito por juego (Todos · VALORANT · CS2 · Fortnite)
      - Arte exacto de cada juego en modos, torneos activos y arenas
      - Hyperiux (ArcLight en hero + ImagePixelReveal en vitrina)
      - Shaders WebGPU (JuegoShaderFondo) separado del hero
      - GSAP + ScrollTrigger (solo transform y opacity)
   ============================================================ */
type FiltroCircuito = "todos" | JuegoDestacadoSlug;

const FILTROS_CIRCUITO: readonly { id: FiltroCircuito; label: string; tag: string }[] = [
  { id: "todos", label: "Circuito completo", tag: "ALL" },
  { id: "valorant", label: "VALORANT", tag: "5V5" },
  { id: "cs2", label: "CS2", tag: "FACEIT" },
  { id: "fortnite", label: "Fortnite", tag: "BR" },
] as const;

function leerJuegoInicial(): FiltroCircuito {
  if (typeof window === "undefined") return "todos";
  try {
    const saved = localStorage.getItem("vants_home_juego");
    if (saved === "valorant" || saved === "cs2" || saved === "fortnite" || saved === "todos") {
      return saved;
    }
  } catch {
    // Sin localStorage
  }
  return "todos";
}

function DashboardInicio() {
  const { estado: rangoUsuario } = useRangoVants();
  const { liveChannels, liveCount } = useDirectosLive();
  const rk = useApi<{ faceit: FilaFaceit[]; xp: FilaXp[] }>("/int/ranking", { refetchMs: 120_000 });
  const rv = useApi<{ jugadores: ValoRankRow[] }>("/int/valorant/ranking", { refetchMs: 120_000 });
  const tCurso = useApi<{ data: Paged<Tournament> }>("/api/tournaments?estado=ongoing&pag=1&porPagina=24");
  const tProx = useApi<{ data: Paged<Tournament> }>("/api/tournaments?estado=upcoming&pag=1&porPagina=24");

  const [juegoActivo, setJuegoActivo] = useState<FiltroCircuito>(leerJuegoInicial);
  const [vitrinaJuego, setVitrinaJuego] = useState<JuegoDestacadoSlug>("valorant");
  const [vitrinaIdx, setVitrinaIdx] = useState(0);
  const [streamIdx, setStreamIdx] = useState(0);
  const [playStream, setPlayStream] = useState(false);

  const pageRef = useRef<HTMLDivElement>(null);
  const postRevealRef = useRef<ImagePixelRevealHandle>(null);

  const seleccionarJuego = (next: FiltroCircuito) => {
    setJuegoActivo(next);
    if (next !== "todos") {
      setVitrinaJuego(next);
      setVitrinaIdx(0);
    }
    try {
      localStorage.setItem("vants_home_juego", next);
    } catch {
      // Sin localStorage
    }
  };

  const temaHero = useMemo(
    () => obtenerTemaJuego(juegoActivo === "todos" ? null : juegoActivo),
    [juegoActivo],
  );
  const temaVitrina = useMemo(() => obtenerTemaJuego(vitrinaJuego), [vitrinaJuego]);
  const piezaVitrina = temaVitrina.galeria[vitrinaIdx % temaVitrina.galeria.length] || temaVitrina.banner;

  const torneosActivos = useMemo(() => {
    const enCurso = (tCurso.data?.data?.items || []).filter((t) => !t.is_demo);
    const proximos = (tProx.data?.data?.items || []).filter((t) => !t.is_demo);
    const vistos = new Set<string>();
    const lista: Tournament[] = [];
    for (const item of [...enCurso, ...proximos]) {
      if (vistos.has(item.slug)) continue;
      vistos.add(item.slug);
      lista.push(item);
    }
    return lista;
  }, [tCurso.data, tProx.data]);

  const conteosArena = useMemo(() => {
    const counts: Record<JuegoDestacadoSlug, number> = { valorant: 0, cs2: 0, fortnite: 0 };
    for (const t of torneosActivos) {
      const slug = resolverSlugJuego(t.game?.slug, `${t.game?.nombre || ""} ${t.nombre}`);
      if (slug === "valorant" || slug === "cs2" || slug === "fortnite") {
        counts[slug] += 1;
      }
    }
    return counts;
  }, [torneosActivos]);

  const torneosFiltrados = useMemo(() => {
    if (juegoActivo === "todos") return torneosActivos.slice(0, 6);
    return torneosActivos
      .filter((t) => resolverSlugJuego(t.game?.slug, `${t.game?.nombre || ""} ${t.nombre}`) === juegoActivo)
      .slice(0, 6);
  }, [torneosActivos, juegoActivo]);

  useGSAP(
    () => {
      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
      if (reduced) return;

      gsap.from(".vf-hero-stagger", {
        y: 16,
        opacity: 0,
        duration: 0.55,
        stagger: 0.07,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });

      gsap.from(".vf-mode-card", {
        y: 22,
        opacity: 0,
        duration: 0.6,
        stagger: 0.09,
        delay: 0.12,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });

      gsap.utils.toArray<HTMLElement>(".vf-scroll-reveal").forEach((section) => {
        gsap.from(section, {
          y: 24,
          opacity: 0,
          duration: 0.6,
          ease: "power2.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: section,
            start: "top 88%",
            once: true,
          },
        });
      });
    },
    { scope: pageRef },
  );

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduced) {
      postRevealRef.current?.setProgress(1);
      return;
    }
    const timer = window.setTimeout(() => {
      postRevealRef.current?.setProgress(0);
      postRevealRef.current?.play();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [piezaVitrina.src]);

  useEffect(() => {
    if (streamIdx >= liveChannels.length && liveChannels.length > 0) {
      setStreamIdx(0);
    }
    setPlayStream(false);
  }, [liveChannels.length, streamIdx]);

  const top5: TopRow[] = useMemo(() => {
    if (juegoActivo === "valorant") {
      const valo = (rv.data?.jugadores || []).slice(0, 5);
      if (valo.length > 0) {
        return valo.map((v, i) => ({
          pos: i + 1,
          pid: v.pid,
          nick: v.nick,
          avatar: v.avatar,
          pais: DEFAULT_COUNTRY_CODE,
          nivel: v.tier || "VALORANT",
          puntos: v.region ? v.region.toUpperCase() : "LATAM",
        }));
      }
    }
    if (juegoActivo !== "fortnite") {
      const faceit = (rk.data?.faceit || []).slice(0, 5);
      if (faceit.length > 0) {
        return faceit.map((f, i) => ({
          pos: f.pos || i + 1,
          pid: f.pid || null,
          nick: f.vants || f.nick,
          avatar: f.avatar,
          pais: normalizeCountryCode(f.pais) || DEFAULT_COUNTRY_CODE,
          nivel: f.nivel != null ? `Nv. ${f.nivel}` : "FACEIT",
          puntos: f.elo != null ? f.elo.toLocaleString("es-VE") : "—",
        }));
      }
    }
    const xp = (rk.data?.xp || []).slice(0, 5);
    return xp.map((x, i) => ({
      pos: x.pos || i + 1,
      pid: x.pid || null,
      nick: x.nick,
      avatar: x.avatar || null,
      pais: DEFAULT_COUNTRY_CODE,
      nivel: x.fundador ? "Fundador" : "VANTS",
      puntos: `${x.xp.toLocaleString("es-VE")} XP`,
    }));
  }, [juegoActivo, rk.data, rv.data]);

  const etiquetaTabla =
    juegoActivo === "valorant" && (rv.data?.jugadores?.length || 0) > 0
      ? "VALORANT · LATAM"
      : juegoActivo !== "fortnite" && (rk.data?.faceit?.length || 0) > 0
        ? "FACEIT CS2 · LATAM"
        : "XP VANTS · LATAM";
  const colPuntos =
    juegoActivo === "valorant" && (rv.data?.jugadores?.length || 0) > 0
      ? "Región"
      : juegoActivo !== "fortnite" && (rk.data?.faceit?.length || 0) > 0
        ? "Elo"
        : "XP";

  const activeStream = liveChannels.length > 0 ? liveChannels[streamIdx % liveChannels.length] : null;
  const hostname = typeof window !== "undefined" ? window.location.hostname : "localhost";

  const cambiarStream = (dir: -1 | 1) => {
    if (liveChannels.length <= 1) return;
    setPlayStream(false);
    setStreamIdx((prev) => (prev + dir + liveChannels.length) % liveChannels.length);
  };

  const repetirReveal = () => {
    postRevealRef.current?.setProgress(0);
    postRevealRef.current?.play();
  };

  const torneosHref = juegoActivo === "todos" ? "/torneos" : `/torneos?juego=${juegoActivo}`;
  const crearHref = juegoActivo === "todos" ? "/torneos/crear" : `/torneos/crear?juego=${juegoActivo}`;
  const bannerHeroArt = juegoActivo === "todos" ? obtenerTemaJuego("cs2").banner : temaHero.banner;

  return (
    <div ref={pageRef} className="v6-page vf-home" data-testid="home-v6" data-juego-activo={juegoActivo}>
      {/* 1. Banner superior con Hyperiux ArcLight + arte del juego activo */}
      <section className="vf-banner" data-testid="home-hero">
        <ArcLightFondo color={temaHero.accent} />
        <div
          className="vf-banner-photo"
          aria-hidden="true"
          style={{
            backgroundImage: `url(${pub(bannerHeroArt.src)})`,
            backgroundPosition: bannerHeroArt.objectPosition,
          }}
        />
        <div className="vf-banner-scrim" aria-hidden="true" />

        <div className="vf-banner-inner">
          <div className="vf-banner-copy">
            <div className="vf-banner-kicker vf-hero-stagger">
              <span className="vf-dot" style={{ background: temaHero.accent, boxShadow: `0 0 10px ${temaHero.accent}` }} aria-hidden />
              <span>VANTS GAMES · TEMPORADA 4</span>
              {liveCount > 0 && (
                <Link href="/en-vivo" className="vf-live-chip">
                  <Radio size={11} aria-hidden /> {liveCount} en directo
                </Link>
              )}
            </div>

            <h1 className="vf-banner-title vf-hero-stagger" data-testid="home-titular">
              {juegoActivo === "todos" ? (
                <>
                  Mejora cada partida con <span className="vf-accent">VANTS Pro</span>
                </>
              ) : (
                <>
                  Circuito oficial de{" "}
                  <span style={{ color: temaHero.accent }}>{temaHero.nombre}</span>
                </>
              )}
            </h1>

            <p className="vf-banner-sub vf-hero-stagger">
              {juegoActivo === "todos"
                ? "Torneos oficiales de VALORANT, CS2 y Fortnite · Insignia PRO verificada · Rankings LATAM en vivo"
                : `${temaHero.subtitulo} · Brackets verificados, salas en vivo y recompensas competitivas`}
            </p>

            {/* Selector rápido de juego del inicio autenticado */}
            <div className="vf-game-switch vf-hero-stagger" role="tablist" aria-label="Cambiar juego del inicio" data-testid="home-game-switch">
              {FILTROS_CIRCUITO.map((item) => {
                const on = juegoActivo === item.id;
                const itemTema = item.id === "todos" ? null : obtenerTemaJuego(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => seleccionarJuego(item.id)}
                    className={"vf-game-pill" + (on ? " on" : "")}
                    style={
                      on && itemTema
                        ? { borderColor: itemTema.accentBorder, background: itemTema.accentSoft }
                        : undefined
                    }
                    data-testid={`home-filter-${item.id}`}
                  >
                    <span>{item.label}</span>
                    <small>{item.tag}</small>
                  </button>
                );
              })}
            </div>

            <div className="vf-banner-actions vf-hero-stagger">
              <Link href="/membresias" className="vf-cta-primary" data-testid="hero-pro">
                <Crown size={15} aria-hidden />
                ACTUALIZAR AHORA
              </Link>
              <Link href={torneosHref} className="vf-cta-ghost" data-testid="hero-torneos">
                <Swords size={15} aria-hidden />
                {juegoActivo === "todos" ? "Explorar torneos" : `Torneos de ${temaHero.etiqueta}`}
              </Link>
            </div>
          </div>

          {/* Tarjeta visual destacada del juego activo + emblema mascota */}
          <div className="vf-banner-art vf-hero-stagger">
            <div
              className="vf-art-glow"
              style={{
                background: `radial-gradient(circle at center, ${temaHero.accent}42, transparent 68%)`,
              }}
            />
            <div className="vf-hero-spotlight" style={{ borderColor: temaHero.accentBorder }}>
              <img
                src={pub(temaHero.destacado.src)}
                alt={temaHero.destacado.alt}
                style={{ objectPosition: temaHero.destacado.objectPosition }}
                className="vf-hero-spotlight-img"
              />
              <div className="vf-hero-spotlight-foot">
                <span className="vf-hero-spotlight-tag" style={{ color: temaHero.accent }}>
                  {temaHero.etiqueta}
                </span>
                <strong>{temaHero.destacado.titulo}</strong>
              </div>
            </div>
            <div className="vf-art-badge" data-testid="home-mascota" title="VANTS Games">
              <img
                src={pub("img/mascota.webp")}
                alt="Mascota oficial de VANTS"
                width={64}
                height={64}
                className="vf-art-mascot"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Contenedor central */}
      <div className="vf-main">
        {/* 2. Hub central: 3 modos con arte del juego activo + Top 5 Rango */}
        <section className="vf-hub-card" aria-label="Centro competitivo" data-testid="home-hub">
          <div className="vf-hub-left">
            <div className="vf-status-bar">
              <div className="vf-status-pill">
                <span className="vf-status-lbl">RANGO VANTS</span>
                <span className="vf-status-val">
                  <span
                    className="vf-rank-dot"
                    style={{ background: rangoUsuario?.actual.color || "#7c8293" }}
                    aria-hidden
                  />
                  {rangoUsuario ? rangoUsuario.actual.nombre : "Sin rango"}
                </span>
              </div>
              <div className="vf-status-pill">
                <span className="vf-status-lbl">CIRCUITO</span>
                <span className="vf-status-val vf-status-active" style={{ color: temaHero.accent }}>
                  <Zap size={12} aria-hidden /> {juegoActivo === "todos" ? "Temporada 4 · LATAM" : `${temaHero.nombre} · S4`}
                </span>
              </div>
              <div className="vf-status-pill">
                <span className="vf-status-lbl">TORNEOS ABIERTOS</span>
                <span className="vf-status-val">
                  <Flame size={12} className="text-[#ff4d63]" aria-hidden />
                  <span className="num">{torneosActivos.length}</span> activos
                </span>
              </div>
            </div>

            <div className="vf-modes-grid">
              {MODOS_PRINCIPALES.map(({ titulo, sub, detalle, to, Icon, testid }, idx) => {
                const pieza = temaHero.modos[idx] || temaHero.destacado;
                const destino = to === "/torneos" && juegoActivo !== "todos" ? `/torneos?juego=${juegoActivo}` : to;
                return (
                  <Link key={to} href={destino} className="vf-mode-card" data-testid={testid}>
                    <div className="vf-mode-media">
                      <img
                        src={pub(pieza.src)}
                        alt={pieza.alt}
                        loading="lazy"
                        style={{ objectPosition: pieza.objectPosition }}
                        className="vf-mode-img"
                      />
                      <div className="vf-mode-scrim" aria-hidden="true" />
                      <span
                        className="vf-mode-game-chip"
                        style={{ borderColor: temaHero.accentBorder, color: "#fff" }}
                      >
                        {pieza.etiqueta}
                      </span>
                      <span className="vf-mode-emblem" aria-hidden>
                        <Icon size={28} strokeWidth={1.8} />
                      </span>
                    </div>
                    <div className="vf-mode-foot">
                      <strong>{titulo}</strong>
                      <span>{sub}</span>
                      <small style={{ color: temaHero.accent }}>{detalle}</small>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="vf-hub-right" data-testid="home-rango-top5">
            <div className="vf-rank-head">
              <div>
                <h2 className="vf-rank-title">Rango</h2>
                <p className="vf-rank-sub">Top 5 · {etiquetaTabla}</p>
              </div>
              <Link href="/clasificacion" className="vf-rank-all">
                VER TODO <ChevronRight size={14} aria-hidden />
              </Link>
            </div>

            <div className="vf-rank-table" role="table" aria-label="Top 5 jugadores">
              <div className="vf-rank-row vf-rank-cols" role="row">
                <span role="columnheader">#</span>
                <span role="columnheader">Jugador</span>
                <span role="columnheader">Nivel</span>
                <span role="columnheader" className="text-right">{colPuntos}</span>
              </div>
              {rk.isLoading && rv.isLoading ? (
                <div className="vf-rank-empty">Cargando clasificación…</div>
              ) : top5.length === 0 ? (
                <div className="vf-rank-empty">
                  Conecta tu cuenta de juego para aparecer en la tabla del circuito.
                </div>
              ) : (
                top5.map((row) => {
                  const body = (
                    <>
                      <span className={"vf-rank-pos" + (row.pos <= 3 ? " top" : "")}>{row.pos}</span>
                      <span className="vf-rank-player">
                        <AvatarImg src={row.avatar || undefined} name={row.nick} size={22} shape="round" />
                        <span className="truncate">{row.nick}</span>
                      </span>
                      <span className="vf-rank-lvl">{row.nivel}</span>
                      <span className="vf-rank-elo num">{row.puntos}</span>
                    </>
                  );
                  return row.pid ? (
                    <Link key={`${row.pos}-${row.nick}`} href={`/u/${row.pid}`} className="vf-rank-row vf-rank-link" role="row">
                      {body}
                    </Link>
                  ) : (
                    <div key={`${row.pos}-${row.nick}`} className="vf-rank-row" role="row">
                      {body}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>

        {/* 3. Torneos activos en vivo con la imagen exacta de cada juego */}
        <section className="vf-section vf-scroll-reveal" aria-label="Torneos activos del circuito" data-testid="home-torneos-activos">
          <div className="vf-sec-top">
            <div>
              <span className="vf-sec-eyebrow">INSCRIPCIÓN EN VIVO · ARTE POR JUEGO</span>
              <h2 className="vf-sec-title">
                {juegoActivo === "todos"
                  ? "Torneos activos del circuito"
                  : `Torneos activos de ${temaHero.nombre}`}
              </h2>
            </div>
            <div className="vf-sec-actions">
              <Link href={crearHref} className="vf-mini-link">
                Crear torneo
              </Link>
              <Link href={torneosHref} className="vf-feed-more">
                Ver todos los torneos <ChevronRight size={14} aria-hidden />
              </Link>
            </div>
          </div>

          {tCurso.isLoading && tProx.isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((n) => (
                <div key={n} className="h-[290px] rounded-[14px] bg-white/[0.03] border border-white/[0.08] animate-pulse" />
              ))}
            </div>
          ) : torneosFiltrados.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {torneosFiltrados.map((t) => (
                <TorneoCard key={t.slug} t={t} />
              ))}
            </div>
          ) : (
            <div className="vf-empty-game-card" style={{ borderColor: temaHero.accentBorder }}>
              <img
                src={pub(temaHero.banner.src)}
                alt={temaHero.banner.alt}
                style={{ objectPosition: temaHero.banner.objectPosition }}
                className="vf-empty-game-bg"
                loading="lazy"
              />
              <div className="vf-empty-game-scrim" aria-hidden="true" />
              <div className="vf-empty-game-body">
                <span className="vf-sec-eyebrow" style={{ color: temaHero.accent }}>
                  {temaHero.etiqueta} · PRÓXIMAMENTE
                </span>
                <h3>
                  {juegoActivo === "todos"
                    ? "Aún no hay torneos abiertos en el circuito"
                    : `Aún no hay torneos abiertos de ${temaHero.nombre}`}
                </h3>
                <p>
                  {juegoActivo === "todos"
                    ? "Publica el primer torneo comunitario o vuelve pronto: los brackets oficiales aparecen aquí automáticamente."
                    : `La arena de ${temaHero.nombre} está lista en VANTS. Publica el primer torneo comunitario o explora los brackets abiertos del circuito.`}
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <Link href={crearHref} className="vf-cta-primary">
                    <Swords size={14} aria-hidden />
                    {juegoActivo === "todos" ? "Crear torneo" : `Crear torneo de ${temaHero.etiqueta}`}
                  </Link>
                  {juegoActivo !== "todos" && (
                    <button type="button" onClick={() => seleccionarJuego("todos")} className="vf-cta-ghost">
                      Ver todos los juegos
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 4. Tres arenas principales: VALORANT · CS2 · Fortnite */}
        <section className="vf-section vf-scroll-reveal" aria-label="Arenas principales por juego" data-testid="home-arenas">
          <div className="vf-sec-top">
            <div>
              <span className="vf-sec-eyebrow">ECOSISTEMA COMPETITIVO</span>
              <h2 className="vf-sec-title">Arenas principales · VALORANT, CS2 y Fortnite</h2>
            </div>
            <Link href="/torneos" className="vf-feed-more">
              Explorar circuito <ChevronRight size={14} aria-hidden />
            </Link>
          </div>

          <div className="vf-arenas-grid">
            {JUEGOS_PRINCIPALES_CIRCUITO.map((slug) => {
              const tema = obtenerTemaJuego(slug);
              const nActivos = conteosArena[slug];
              const activo = juegoActivo === slug;
              return (
                <article
                  key={slug}
                  className={"vf-arena-card" + (activo ? " on" : "")}
                  style={{ borderColor: activo ? tema.accentBorder : undefined }}
                  data-testid={`arena-card-${slug}`}
                >
                  <div className="vf-arena-media">
                    <img
                      src={pub(tema.banner.src)}
                      alt={tema.banner.alt}
                      loading="lazy"
                      style={{ objectPosition: tema.banner.objectPosition }}
                    />
                    <div className="vf-arena-scrim" aria-hidden="true" />
                    <span className="vf-arena-badge" style={{ background: tema.accentSoft, borderColor: tema.accentBorder, color: "#fff" }}>
                      <Gamepad2 size={12} style={{ color: tema.accent }} aria-hidden />
                      {tema.etiqueta}
                    </span>
                    <span className="vf-arena-count num">
                      {nActivos > 0 ? `${nActivos} ${nActivos === 1 ? "torneo" : "torneos"}` : "Arena lista"}
                    </span>
                  </div>
                  <div className="vf-arena-body">
                    <h3>{tema.nombre}</h3>
                    <p>{tema.subtitulo}</p>
                    <div className="vf-arena-actions">
                      <Link href={`/torneos?juego=${slug}`} className="vf-arena-link" style={{ color: tema.accent }}>
                        Ver torneos <ChevronRight size={14} aria-hidden />
                      </Link>
                      <button
                        type="button"
                        onClick={() => seleccionarJuego(activo ? "todos" : slug)}
                        className="vf-arena-focus-btn"
                      >
                        {activo ? "Ver todos" : "Enfocar"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* 5. Vitrina WebGPU Shaders + Hyperiux ImagePixelReveal (separada del Hero ArcLight) */}
        <section
          className="vf-shader-arena vf-scroll-reveal"
          aria-label="Galería interactiva por juego con Shaders WebGPU"
          data-testid="home-shader-arena"
        >
          <JuegoShaderFondo juego={vitrinaJuego} opacity={0.78} />

          <div className="vf-shader-inner">
            <div className="vf-shader-copy">
              <div className="vf-shader-kicker">
                <Sparkles size={13} style={{ color: temaVitrina.accent }} aria-hidden />
                <span>ARENA VISUAL · SHADERS WEBGPU + HYPERIUX</span>
              </div>
              <h2 className="vf-shader-title">
                Identidad propia para cada{" "}
                <span style={{ color: temaVitrina.accent }}>{temaVitrina.nombre}</span>
              </h2>
              <p className="vf-shader-desc">
                Explora la galería oficial de cada título del circuito. Selecciona un juego y haz clic en cualquier pieza para disparar la revelación pixelada con fondo reactivo WebGPU.
              </p>

              <div className="vf-shader-tabs" role="tablist" aria-label="Elegir juego en la galería">
                {JUEGOS_PRINCIPALES_CIRCUITO.map((slug) => {
                  const t = obtenerTemaJuego(slug);
                  const on = vitrinaJuego === slug;
                  return (
                    <button
                      key={slug}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      onClick={() => {
                        setVitrinaJuego(slug);
                        setVitrinaIdx(0);
                      }}
                      className={"vf-shader-tab" + (on ? " on" : "")}
                      style={on ? { borderColor: t.accentBorder, background: t.accentSoft } : undefined}
                      data-testid={`shader-tab-${slug}`}
                    >
                      {t.etiqueta}
                    </button>
                  );
                })}
              </div>

              <div className="vf-shader-thumbs" role="group" aria-label={`Galería de ${temaVitrina.nombre}`}>
                {temaVitrina.galeria.map((item, idx) => {
                  const activeThumb = idx === vitrinaIdx % temaVitrina.galeria.length;
                  return (
                    <button
                      key={item.src}
                      type="button"
                      onClick={() => setVitrinaIdx(idx)}
                      className={"vf-shader-thumb" + (activeThumb ? " on" : "")}
                      style={activeThumb ? { borderColor: temaVitrina.accent } : undefined}
                      title={item.titulo}
                    >
                      <img
                        src={pub(item.src)}
                        alt={item.alt}
                        loading="lazy"
                        style={{ objectPosition: item.objectPosition }}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="vf-shader-actions">
                <Link href={`/torneos?juego=${vitrinaJuego}`} className="vf-cta-primary">
                  <Trophy size={14} aria-hidden />
                  Competir en {temaVitrina.etiqueta}
                </Link>
                <button
                  type="button"
                  onClick={repetirReveal}
                  className="vf-cta-ghost"
                  data-testid="button-replay-pixel-reveal"
                >
                  <RotateCcw size={14} aria-hidden />
                  Repetir Pixel Reveal
                </button>
              </div>
            </div>

            <div className="vf-shader-stage">
              <div className="vf-post-media vf-shader-media" data-testid="home-arena-reveal">
                <ImagePixelReveal
                  key={piezaVitrina.src}
                  ref={postRevealRef}
                  imageSrc={pub(piezaVitrina.src)}
                  alt={piezaVitrina.alt}
                  objectPosition={piezaVitrina.objectPosition}
                  gridSize={24}
                  edgeHeight={0.38}
                  duration={1.25}
                  direction="down"
                  autoScrub={false}
                  className="vf-post-reveal"
                />
                <div className="vf-shader-caption">
                  <div>
                    <span style={{ color: temaVitrina.accent }}>{piezaVitrina.etiqueta}</span>
                    <strong>{piezaVitrina.titulo}</strong>
                  </div>
                  <Link href="/clips" className="vf-mini-link">
                    <Film size={13} aria-hidden /> Clips
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Feed inferior en 3 columnas */}
        <section className="vf-feed-grid vf-scroll-reveal" aria-label="Actividad del ecosistema">
          <div className="vf-feed-col">
            <div className="vf-feed-head">
              <h2>Streams en vivo</h2>
              <div className="vf-pager">
                <button
                  type="button"
                  onClick={() => cambiarStream(-1)}
                  disabled={liveChannels.length <= 1}
                  aria-label="Stream anterior"
                >
                  <ChevronLeft size={14} />
                </button>
                <span>
                  {liveChannels.length > 0 ? `${(streamIdx % liveChannels.length) + 1} / ${liveChannels.length}` : "0 / 0"}
                </span>
                <button
                  type="button"
                  onClick={() => cambiarStream(1)}
                  disabled={liveChannels.length <= 1}
                  aria-label="Siguiente stream"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>

            <div className="vf-stream-card">
              {activeStream ? (
                <>
                  <div className="vf-stream-stage">
                    {playStream ? (
                      <iframe
                        src={buildEmbedUrl(activeStream.plataforma, activeStream.canal, hostname)}
                        title={`Directo de ${activeStream.nombre}`}
                        allowFullScreen
                        className="vf-stream-iframe"
                      />
                    ) : (
                      <button
                        type="button"
                        className="vf-stream-preview"
                        onClick={() => setPlayStream(true)}
                        aria-label={`Reproducir directo de ${activeStream.nombre}`}
                      >
                        {activeStream.miniatura ? (
                          <img src={activeStream.miniatura} alt={activeStream.nombre} loading="lazy" />
                        ) : (
                          <div className="vf-stream-placeholder" />
                        )}
                        <span className="vf-stream-play" aria-hidden>
                          <Play size={24} fill="currentColor" />
                        </span>
                        <span className="vf-stream-plat">
                          {activeStream.plataforma === "kick" ? "Kick" : "Twitch"}
                        </span>
                      </button>
                    )}
                  </div>
                  <div className="vf-stream-meta">
                    <div className="min-w-0">
                      <strong className="truncate block">{activeStream.nombre}</strong>
                      <small className="truncate block">{activeStream.juego || "En vivo"}</small>
                    </div>
                    <div className="vf-stream-viewers">
                      <Eye size={13} aria-hidden />
                      <span>{activeStream.espectadores ?? 0}</span>
                    </div>
                  </div>
                </>
              ) : (
                <Link href="/en-vivo" className="vf-stream-empty">
                  <Radio size={26} aria-hidden />
                  <strong>Directos del circuito</strong>
                  <small>Explora los canales oficiales de Twitch y Kick en vivo</small>
                </Link>
              )}
            </div>
          </div>

          <div className="vf-feed-col">
            <div className="vf-feed-head">
              <h2>Recargar</h2>
              <Link href="/recargar" className="vf-feed-more">
                Ver paquetes <ChevronRight size={13} aria-hidden />
              </Link>
            </div>
            <Link href="/recargar" className="vf-promo-tile">
              <div className="vf-promo-art vf-promo-recargar">
                <CreditCard size={34} strokeWidth={1.6} aria-hidden />
                <span>PASE S4 · PLANES · CÓDIGOS</span>
              </div>
              <div className="vf-promo-body">
                <strong>Recargas oficiales VANTS</strong>
                <small>Activa tu Pase S4, canjea códigos o elige tu plan con pago seguro por Stripe.</small>
              </div>
            </Link>
          </div>

          <div className="vf-feed-col vf-feed-stack">
            <div className="vf-pro-box">
              <div className="vf-pro-top">
                <span className="vf-pro-tag">MEMBRESÍA OFICIAL</span>
                <h3>Pasar a VANTS Pro</h3>
                <p>
                  Desbloquea insignia PRO verificada, inscripciones sin fee en torneos abiertos, prioridad competitiva y ventajas de temporada.
                </p>
              </div>
              <div className="vf-pro-foot">
                <span>Desde 4,99 € / mes</span>
                <Link href="/membresias" className="vf-pro-btn">
                  VER PLANES
                </Link>
              </div>
            </div>

            <div>
              <div className="vf-feed-head">
                <h2>Temporada 4</h2>
                <Link href="/agenda" className="vf-feed-more">
                  Ver agenda <ChevronRight size={13} aria-hidden />
                </Link>
              </div>
              <Link href="/agenda" className="vf-promo-tile">
                <div className="vf-promo-art vf-promo-season">
                  <span className="vf-season-badge">VANTS · LATAM</span>
                  <strong className="vf-season-big">SEASON 4</strong>
                </div>
                <div className="vf-promo-body">
                  <strong>VANTS Temporada 4 está activa</strong>
                  <small>Consulta los próximos partidos, horarios de torneos y tus inscripciones.</small>
                </div>
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function Home() {
  const { status } = useAuth();
  const autenticado = status === "autenticado" || PREVIA_SIN_LOGIN;
  return autenticado ? <DashboardInicio /> : <PortadaInvitado />;
}
