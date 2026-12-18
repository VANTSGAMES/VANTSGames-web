import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Crown,
  Eye,
  Flame,
  Gamepad2,
  Play,
  Radio,
  Shield,
  Swords,
  Trophy,
  User,
  Users,
  Zap,
} from "lucide-react";
import { pub, type Paged, type Tournament } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { useAuth } from "@/lib/auth";
import { PREVIA_SIN_LOGIN } from "@/lib/previa";
import { useRangoVants } from "@/lib/panel";
import { JUEGOS, torneosPorJuego } from "@/lib/juegos";
import {
  JUEGOS_PRINCIPALES_CIRCUITO,
  obtenerArtePorJuego,
  obtenerArteTorneo,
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
import { RiotSignOnBanner } from "@/components/RiotSignOnBanner";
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

const JUEGOS_MEJORES = ["cs2", "valorant", "lol", "fortnite"] as const;
const JUEGOS_HERO_STRIP = ["valorant", "cs2", "lol", "fortnite", "fc27", "freefire", "warzone"] as const;

const VITRINA_EN_VIVO = [
  { slug: "valorant", nombre: "VALORANT · 5v5", modo: "5V5", sub: "Circuito táctico LATAM", seed: "live-val-5v5" },
  { slug: "cs2", nombre: "CS2 · 5v5 FACEIT", modo: "5V5", sub: "Divisiones verificadas", seed: "live-cs2-5v5" },
  { slug: "fortnite", nombre: "Fortnite · Duos", modo: "2V2", sub: "Build & Zero Build", seed: "live-fn-2v2" },
  { slug: "lol", nombre: "League of Legends · 5v5", modo: "5V5", sub: "Copas comunitarias", seed: "live-lol-5v5" },
] as const;

function extraerModoCorto(formato?: string | null): string {
  const txt = (formato || "").toUpperCase();
  const match = txt.match(/\b([1-5]V[1-5])\b/);
  if (match) return match[1];
  if (txt.includes("DUO")) return "2V2";
  if (txt.includes("SOLO")) return "1V1";
  if (txt.includes("SQUAD")) return "4V4";
  return "5V5";
}

/* ============================================================
   1. PORTADA PÚBLICA SIN INICIO DE SESIÓN
      Layout editorial biselado (Figma Tournaments) adaptado
      a la identidad oficial VANTS GAMES (#0a0a0b + #ff0d2e)
   ============================================================ */
function PortadaInvitado() {
  const { liveCount } = useDirectosLive();
  const rk = useApi<{ faceit: FilaFaceit[]; xp: FilaXp[] }>("/int/ranking", { refetchMs: 120_000 });
  const rv = useApi<{ jugadores: ValoRankRow[] }>("/int/valorant/ranking", { refetchMs: 120_000 });
  const tCurso = useApi<{ data: Paged<Tournament> }>("/api/tournaments?estado=ongoing&pag=1&porPagina=24");
  const tProx = useApi<{ data: Paged<Tournament> }>("/api/tournaments?estado=upcoming&pag=1&porPagina=24");

  const [juegoTabla, setJuegoTabla] = useState<"cs2" | "valorant">("cs2");
  const [modoTabla, setModoTabla] = useState<"jugadores" | "equipos">("jugadores");

  const enCurso = useMemo(
    () => (tCurso.data?.data?.items || []).filter((t) => !t.is_demo),
    [tCurso.data],
  );
  const proximos = useMemo(
    () => (tProx.data?.data?.items || []).filter((t) => !t.is_demo),
    [tProx.data],
  );
  const conteosJuego = useMemo(() => torneosPorJuego(enCurso, proximos), [enCurso, proximos]);

  const tarjetasEnVivo = useMemo(() => {
    const reales = [...enCurso, ...proximos].slice(0, 4).map((t) => {
      const arte = obtenerArteTorneo(t, "card");
      const vivo = t.estado === "ongoing" || t.estado === "live";
      return {
        key: t.slug,
        href: "/torneos/" + t.slug,
        src: pub(arte.src),
        objectPosition: arte.objectPosition,
        etiquetaLateral: vivo ? "TORNEO EN VIVO" : "INSCRIPCIÓN ABIERTA",
        esVivo: vivo,
        modo: extraerModoCorto(t.formato),
        juegoLabel: arte.tema.etiqueta,
        titulo: t.nombre,
        meta: t.max_teams ? `${t.max_teams} equipos · ${t.region || "LATAM"}` : t.region || "Circuito LATAM",
      };
    });
    if (reales.length >= 4) return reales;

    const usados = new Set(reales.map((r) => r.juegoLabel.toLowerCase()));
    const relleno = VITRINA_EN_VIVO.filter((v) => !usados.has(v.slug))
      .slice(0, 4 - reales.length)
      .map((v) => {
        const arte = obtenerArtePorJuego(v.slug, "card", v.seed);
        return {
          key: v.seed,
          href: `/torneos?juego=${v.slug}`,
          src: pub(arte.src),
          objectPosition: arte.objectPosition,
          etiquetaLateral: "CIRCUITO ACTIVO",
          esVivo: false,
          modo: v.modo,
          juegoLabel: arte.tema.etiqueta,
          titulo: v.nombre,
          meta: v.sub,
        };
      });
    return [...reales, ...relleno];
  }, [enCurso, proximos]);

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
  const juegosMejores = JUEGOS_MEJORES.map((slug) => JUEGOS.find((j) => j.slug === slug)).filter(
    (g): g is (typeof JUEGOS)[number] => Boolean(g),
  );
  const juegosStrip = JUEGOS_HERO_STRIP.map((slug) => JUEGOS.find((j) => j.slug === slug)).filter(
    (g): g is (typeof JUEGOS)[number] => Boolean(g),
  );
  const posterCs2 = JUEGOS.find((j) => j.slug === "cs2");
  const posterVal = JUEGOS.find((j) => j.slug === "valorant");

  return (
    <div className="v6-page vg-guest" data-testid="home-v6">
      {/* 1. HERO FULL-BLEED CON CORTE DIAGONAL INFERIOR (Figma 62:415 → VANTS GAMES) */}
      <section className="vg-hero-stage" data-testid="home-hero">
        <div
          className="vg-hero-bg"
          aria-hidden="true"
          style={{ backgroundImage: `url(${pub("img/juegos/valorant/neon.webp")})` }}
        />
        <div className="vg-hero-scrim" aria-hidden="true" />
        <div className="vg-hero-beams" aria-hidden="true" />

        <div className="vg-hero-center">
          <div className="vg-hero-badge-row">
            <span className="vg-hero-mascot" data-testid="home-mascota">
              <img src={pub("img/mascota.webp")} alt="Mascota oficial de VANTS" width={30} height={30} />
            </span>
            <span className="vg-online-dot" aria-hidden />
            <strong>CIRCUITO LATAM</strong>
            <span className="vg-hero-badge-sep">·</span>
            <span>{liveCount > 0 ? `${liveCount} streams en vivo ahora` : "Temporada 4 activa"}</span>
          </div>

          <h1 className="vg-hero-display" data-testid="home-titular">
            <span>DEMUESTRA TU</span>
            <span>
              TALENTO Y CONSIGUE <span className="vg-accent">VISIBILIDAD.</span>
            </span>
          </h1>

          <p className="vg-hero-subtitle">
            Arma tu escuadra o únete a un torneo oficial en Latinoamérica. Compite en brackets verificados, sube en los rankings reales y muestra tu potencial sin techo.
          </p>

          <div className="vg-hero-actions">
            <Link href="/torneos" className="vg-chamfer-btn vg-chamfer-primary">
              <Trophy size={15} aria-hidden />
              VER TORNEOS
            </Link>
            <Link href="/registro" className="vg-chamfer-btn vg-chamfer-light" data-testid="hero-registro">
              <Swords size={15} aria-hidden />
              JUGAR AHORA
            </Link>
            <Link href="/riot" className="vg-chamfer-btn vg-chamfer-riot" data-testid="hero-riot">
              <Shield size={14} className="text-[#ff4655]" aria-hidden />
              CONECTAR CON RIOT
            </Link>
          </div>
        </div>

        {/* Tira horizontal de títulos oficiales anclada al pie del hero */}
        <div className="vg-game-strip" aria-label="Juegos del circuito VANTS">
          <div className="vg-game-strip-inner">
            {juegosStrip.map((g) => (
              <Link key={g.slug} href={`/torneos?juego=${g.slug}`} className="vg-game-strip-item">
                <span className="vg-game-strip-dot" aria-hidden="true" />
                <span>{g.label}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 1B. BLOQUE OFICIAL DE RIOT SIGN ON (VISIBLE EN PORTADA PÚBLICA PARA JUGADORES Y REVISIÓN RIOT) */}
      <RiotSignOnBanner variant="guest" />

      {/* 2. MEJORES TORNEOS (4 tarjetas verticales biseladas + texto fantasma gigante detrás) */}
      <section className="vg-sec vg-dark vg-ghost-wrap">
        <span className="vg-ghost-word" aria-hidden="true">TORNEOS</span>
        <div className="vg-wrap vg-rel">
          <div className="vg-section-bar">
            <h2 className="vg-h2-bar">MEJORES TORNEOS</h2>
            <Link href="/torneos" className="vg-view-all">
              VER TODOS LOS JUEGOS <ArrowRight size={15} aria-hidden />
            </Link>
          </div>

          <div className="vg-cards-grid-4">
            {juegosMejores.map((g) => {
              const activos = conteosJuego[g.slug] || 0;
              return (
                <Link key={g.slug} href={`/torneos?juego=${g.slug}`} className="vg-game-card">
                  <div className="vg-game-card-art">
                    {g.img ? (
                      <img src={pub(g.img)} alt={g.nombre} loading="lazy" />
                    ) : (
                      <div className="vg-game-card-fallback">{g.label}</div>
                    )}
                    <div className="vg-game-card-scrim" aria-hidden="true" />
                    <span className="vg-game-card-plat">{g.plataforma}</span>
                  </div>
                  <div className="vg-game-card-foot">
                    <strong>{g.nombre}</strong>
                    <span className="vg-game-card-meta">
                      <Trophy size={13} aria-hidden />
                      {activos > 0
                        ? `${activos} ${activos === 1 ? "torneo activo" : "torneos activos"}`
                        : "Circuito oficial"}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. BANNER BISELADO DE RANKING (Figma 65:98 → VANTS Carmesí) + TABLA EN VIVO */}
      <section className="vg-sec vg-dark vg-rank-sec">
        <div className="vg-wrap">
          <div className="vg-rank-banner">
            <div className="vg-rank-banner-rays" aria-hidden="true" />
            <div className="vg-rank-banner-copy">
              <div className="vg-rank-kicker">
                <span className="vg-rank-line" aria-hidden="true" />
                <span>MUÉSTRALO AL MUNDO</span>
              </div>
              <h2 className="vg-rank-h2">
                SUBE TU CLASIFICACIÓN
                <br />
                A LA CIMA DEL RANK
              </h2>
              <p className="vg-rank-lead">
                Escala posiciones en CS2 (FACEIT), VALORANT y XP VANTS. Compite en solitario o con tu escuadra verificada.
              </p>
              <div className="vg-rank-actions">
                <Link href="/clasificacion" className="vg-chamfer-btn vg-chamfer-rank">
                  VER CLASIFICACIÓN
                </Link>
                <Link href="/registro" className="vg-chamfer-btn vg-chamfer-dark">
                  CREAR CUENTA
                </Link>
              </div>
            </div>

            <div className="vg-rank-visual" aria-label="Competidores destacados">
              <div
                className="vg-rank-art-bg"
                aria-hidden="true"
                style={{ backgroundImage: `url(${pub("img/juegos/cs2/darryl.webp")})` }}
              />
              <div className="vg-rank-podium">
                <article className="vg-podium-chip">
                  <img
                    src={destacado1?.avatar || pub("img/home-trofeo.webp")}
                    alt={destacado1?.nick || "Líder VANTS"}
                    width={46}
                    height={46}
                    referrerPolicy="no-referrer"
                  />
                  <div>
                    <span className="vg-podium-tag">#1 TOP LATAM</span>
                    <strong>{destacado1?.nick || "VANTS Pro"}</strong>
                    <small>{destacado1?.puntos || "Temporada 4"}</small>
                  </div>
                </article>
                <article className="vg-podium-chip vg-podium-chip-2">
                  <img
                    src={destacado2?.avatar || pub("img/mascota.webp")}
                    alt={destacado2?.nick || "Top 2 VANTS"}
                    width={46}
                    height={46}
                    referrerPolicy="no-referrer"
                  />
                  <div>
                    <span className="vg-podium-tag">#2 CIRCUITO</span>
                    <strong>{destacado2?.nick || "Escuadra LATAM"}</strong>
                    <small>{destacado2?.puntos || "Rank verificado"}</small>
                  </div>
                </article>
              </div>
            </div>
          </div>

          {/* Tabla en vivo de jugadores y equipos */}
          <div className="vg-lb-block">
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
        </div>
      </section>

      {/* 4. TORNEIOS EN VIVO (4 tarjetas biseladas con etiqueta vertical + marca de agua 1V1/5V5) */}
      <section className="vg-sec vg-dark vg-ghost-wrap">
        <span className="vg-ghost-word" aria-hidden="true">EN VIVO</span>
        <div className="vg-wrap vg-rel">
          <div className="vg-section-bar">
            <h2 className="vg-h2-bar">TORNEOS EN VIVO</h2>
            <Link href="/en-vivo" className="vg-view-all">
              VER DIRECTOS Y AGENDA <ArrowRight size={15} aria-hidden />
            </Link>
          </div>

          <div className="vg-cards-grid-4">
            {tarjetasEnVivo.map((card) => (
              <Link key={card.key} href={card.href} className="vg-live-card">
                <div className="vg-live-card-art">
                  <img
                    src={card.src}
                    alt={card.titulo}
                    loading="lazy"
                    style={{ objectPosition: card.objectPosition }}
                  />
                  <div className="vg-live-card-scrim" aria-hidden="true" />
                  <span className={"vg-live-vertical" + (card.esVivo ? " is-live" : "")}>
                    {card.esVivo && <i aria-hidden="true" />}
                    {card.etiquetaLateral}
                  </span>
                  <span className="vg-live-mode-bg" aria-hidden="true">{card.modo}</span>
                  <div className="vg-live-card-overlay">
                    <span className="vg-live-game-label">{card.juegoLabel}</span>
                  </div>
                </div>
                <div className="vg-game-card-foot">
                  <strong className="truncate">{card.titulo}</strong>
                  <span className="vg-game-card-meta">
                    <Trophy size={13} aria-hidden />
                    {card.meta}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 5. BANNER DIVIDIDO COMUNIDAD Y ESCUADRAS (Figma split chamfered block) */}
      <section className="vg-sec vg-dark vg-squad-sec">
        <div className="vg-wrap">
          <div className="vg-squad-split">
            <div className="vg-squad-photo">
              <img
                src={pub("img/juegos/fortnite/manic-highground.webp")}
                alt="Escuadras compitiendo en VANTS GAMES"
                loading="lazy"
              />
              <div className="vg-squad-photo-scrim" aria-hidden="true" />
              <p className="vg-squad-photo-caption">
                Compite en torneos oficiales, ligas de equipos y copas comunitarias cada semana en toda Latinoamérica.
              </p>
            </div>
            <div className="vg-squad-panel">
              <span className="vg-squad-ghost" aria-hidden="true">GRUPOS</span>
              <div className="vg-squad-kicker">
                <Users size={15} aria-hidden />
                <span>COMUNIDAD Y ESCUADRAS</span>
              </div>
              <h2 className="vg-squad-h2">
                REÚNE A TUS AMIGOS O
                <br />
                ÚNETE A UN EQUIPO
              </h2>
              <p className="vg-squad-text">
                Registra tu roster oficial, participa en copas creadas por la comunidad y construye tu historial competitivo verificado en VANTS GAMES.
              </p>
              <div className="vg-squad-actions">
                <Link href="/registro" className="vg-chamfer-btn vg-chamfer-dark">
                  EMPEZAR AHORA
                </Link>
                <Link href="/copas" className="vg-chamfer-btn vg-chamfer-squad-outline">
                  EXPLORAR COPAS
                </Link>
              </div>
            </div>
          </div>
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
  const [streamIdx, setStreamIdx] = useState(0);
  const [playStream, setPlayStream] = useState(false);

  const pageRef = useRef<HTMLDivElement>(null);

  const seleccionarJuego = (next: FiltroCircuito) => {
    setJuegoActivo(next);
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
              <Link href="/riot" className="vf-cta-ghost" data-testid="hero-riot">
                <Shield size={15} className="text-[#ff4655]" aria-hidden />
                Conectar con Riot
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

        {/* 2B. Bloque oficial de Riot Sign On (VALORANT · Opt-in) */}
        <RiotSignOnBanner variant="dashboard" />

        {/* 3. Torneos activos en vivo con la imagen exacta de cada juego */}
        <section className="vf-section vf-scroll-reveal" aria-label="Torneos activos del circuito" data-testid="home-torneos-activos">
          <div className="vf-sec-top">
            <div>
              <span className="vf-sec-eyebrow">INSCRIPCIÓN ABIERTA · CIRCUITO VANTS</span>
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
                      {slug === "valorant" ? (
                        <Link href="/riot" className="vf-arena-focus-btn">
                          Riot Sign On
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => seleccionarJuego(activo ? "todos" : slug)}
                          className="vf-arena-focus-btn"
                        >
                          {activo ? "Ver todos" : "Enfocar"}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* 5. Feed inferior en 3 columnas */}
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
