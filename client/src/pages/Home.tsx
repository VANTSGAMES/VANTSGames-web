import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Crown,
  Eye,
  Film,
  Play,
  Radio,
  RotateCcw,
  Shield,
  Swords,
  Trophy,
  User,
  Zap,
} from "lucide-react";
import { pub } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { useAuth } from "@/lib/auth";
import { PREVIA_SIN_LOGIN } from "@/lib/previa";
import { useRangoVants } from "@/lib/panel";
import { JUEGOS } from "@/lib/juegos";
import { AvatarImg } from "@/components/ui-vants";
import { BanderaPais } from "@/components/BanderaPais";
import { useDirectosLive } from "@/components/DirectosLive";
import { buildEmbedUrl } from "@/lib/liveStreams";
import { ArcLightFondo } from "@/components/ArcLightFondo";
import ImagePixelReveal, { type ImagePixelRevealHandle } from "@/components/effects/image-pixel-reveal";
import { normalizeCountryCode, DEFAULT_COUNTRY_CODE } from "@/lib/playerProfileMeta";
import type { FilaFaceit, FilaXp } from "./Vants";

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
   ============================================================ */
function DashboardInicio() {
  const { estado: rangoUsuario } = useRangoVants();
  const { liveChannels, liveCount } = useDirectosLive();
  const rk = useApi<{ faceit: FilaFaceit[]; xp: FilaXp[] }>("/int/ranking", { refetchMs: 120_000 });

  const [streamIdx, setStreamIdx] = useState(0);
  const [playStream, setPlayStream] = useState(false);
  const postRevealRef = useRef<ImagePixelRevealHandle>(null);

  useEffect(() => {
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduced) {
      postRevealRef.current?.setProgress(1);
      return;
    }
    const timer = window.setTimeout(() => {
      postRevealRef.current?.setProgress(0);
      postRevealRef.current?.play();
    }, 260);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (streamIdx >= liveChannels.length && liveChannels.length > 0) {
      setStreamIdx(0);
    }
    setPlayStream(false);
  }, [liveChannels.length, streamIdx]);

  const top5: TopRow[] = useMemo(() => {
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
  }, [rk.data]);

  const usaFaceit = (rk.data?.faceit?.length || 0) > 0;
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

  return (
    <div className="v6-page vf-home" data-testid="home-v6">
      {/* 1. Banner promocional superior a todo ancho */}
      <section className="vf-banner" data-testid="home-hero">
        <ArcLightFondo />
        <div className="vf-banner-inner">
          <div className="vf-banner-copy">
            <div className="vf-banner-kicker">
              <span className="vf-dot" aria-hidden />
              <span>VANTS GAMES · TEMPORADA 4</span>
              {liveCount > 0 && (
                <Link href="/en-vivo" className="vf-live-chip">
                  <Radio size={11} aria-hidden /> {liveCount} en directo
                </Link>
              )}
            </div>
            <h1 className="vf-banner-title" data-testid="home-titular">
              Mejora cada partida con <span className="vf-accent">VANTS Pro</span>
            </h1>
            <p className="vf-banner-sub">
              Juega torneos oficiales · Insignia PRO verificada · Obtén recompensas competitivas
            </p>
            <div className="vf-banner-actions">
              <Link href="/membresias" className="vf-cta-primary" data-testid="hero-pro">
                <Crown size={15} aria-hidden />
                ACTUALIZAR AHORA
              </Link>
              <Link href="/torneos" className="vf-cta-ghost" data-testid="hero-torneos">
                <Swords size={15} aria-hidden />
                Explorar torneos
              </Link>
            </div>
          </div>

          <div className="vf-banner-art" aria-hidden="true">
            <div className="vf-art-glow" />
            <div className="vf-art-badge" data-testid="home-mascota">
              <img
                src={pub("img/mascota.webp")}
                alt="Mascota oficial de VANTS"
                width={96}
                height={96}
                className="vf-art-mascot"
              />
            </div>
            <img
              src={pub("img/home-trofeo.webp")}
              alt=""
              width={118}
              height={140}
              className="vf-art-trophy"
            />
          </div>
        </div>
      </section>

      {/* Contenedor central */}
      <div className="vf-main">
        {/* 2. Hub central: 3 modos verticales + Top 5 Rango */}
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
                <span className="vf-status-val vf-status-active">
                  <Zap size={12} aria-hidden /> Temporada 4 · LATAM
                </span>
              </div>
            </div>

            <div className="vf-modes-grid">
              {MODOS_PRINCIPALES.map(({ titulo, sub, detalle, to, Icon, testid }) => (
                <Link key={to} href={to} className="vf-mode-card" data-testid={testid}>
                  <div className="vf-mode-glow">
                    <span className="vf-mode-emblem" aria-hidden>
                      <Icon size={42} strokeWidth={1.75} />
                    </span>
                  </div>
                  <div className="vf-mode-foot">
                    <strong>{titulo}</strong>
                    <span>{sub}</span>
                    <small>{detalle}</small>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="vf-hub-right" data-testid="home-rango-top5">
            <div className="vf-rank-head">
              <div>
                <h2 className="vf-rank-title">Rango</h2>
                <p className="vf-rank-sub">
                  Top 5 · {usaFaceit ? "FACEIT CS2" : "XP VANTS"} · LATAM
                </p>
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
                <span role="columnheader" className="text-right">{usaFaceit ? "Elo" : "XP"}</span>
              </div>
              {rk.isLoading ? (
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

        {/* 3. Feed inferior en 3 columnas */}
        <section className="vf-feed-grid" aria-label="Actividad del ecosistema">
          <div className="vf-feed-col">
            <div className="vf-feed-head">
              <h2>Última publicación</h2>
              <Link href="/comunidad" className="vf-feed-more">
                Ver comunidad <ChevronRight size={13} aria-hidden />
              </Link>
            </div>
            <article className="vf-post-card">
              <div className="vf-post-author">
                <span className="vf-post-mark" aria-hidden>V</span>
                <div>
                  <strong>VANTS GAMES</strong>
                  <small>Temporada 4 · Destacado</small>
                </div>
                <button
                  type="button"
                  onClick={repetirReveal}
                  className="vf-replay-btn"
                  title="Repetir efecto Pixel Reveal"
                  data-testid="button-replay-pixel-reveal"
                >
                  <RotateCcw size={12} aria-hidden />
                </button>
              </div>
              <p className="vf-post-copy">
                Envía tus mejores jugadas de la Temporada 4 desde VANTS PC para destacar en la vitrina oficial de clips y ganar visibilidad en el circuito LATAM.
              </p>
              <div className="vf-post-media" data-testid="home-arena-reveal">
                <ImagePixelReveal
                  ref={postRevealRef}
                  imageSrc={pub("img/patrocinadores-arena.jpg")}
                  alt="Arena oficial de esports VANTS Games"
                  gridSize={26}
                  edgeHeight={0.4}
                  duration={1.5}
                  direction="down"
                  autoScrub={false}
                  className="vf-post-reveal"
                />
              </div>
              <div className="vf-post-footer">
                <div>
                  <strong>Temporada 4 · Mejores Clips</strong>
                  <small>Vitrina de la comunidad · VALORANT &amp; CS2</small>
                </div>
                <Link href="/clips" className="vf-mini-link">
                  <Film size={13} aria-hidden /> Ir a Clips
                </Link>
              </div>
            </article>
          </div>

          <div className="vf-feed-col vf-feed-stack">
            <div>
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

            <div>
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
