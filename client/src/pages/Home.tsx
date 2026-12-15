import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import {
  Award,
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
  Zap,
} from "lucide-react";
import { pub } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { useAuth } from "@/lib/auth";
import { PREVIA_SIN_LOGIN } from "@/lib/previa";
import { useRangoVants } from "@/lib/panel";
import { AvatarImg } from "@/components/ui-vants";
import { useDirectosLive } from "@/components/DirectosLive";
import { buildEmbedUrl } from "@/lib/liveStreams";
import { ArcLightFondo } from "@/components/ArcLightFondo";
import ImagePixelReveal, { type ImagePixelRevealHandle } from "@/components/effects/image-pixel-reveal";
import type { FilaFaceit, FilaXp } from "./Vants";

/* ============================================================
   Inicio VANTS · Dashboard competitivo (estilo FACEIT + VANTS)
   Banner superior VANTS Pro + Hub central (3 modos + Top 5 Rango)
   + Feed inferior (Última publicación, Streams en vivo, Recargar,
   VANTS Pro y Temporada 4).
   ============================================================ */

interface TopRow {
  pos: number;
  pid: string | null;
  nick: string;
  avatar: string | null;
  nivel: string;
  puntos: string;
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

export default function Home() {
  const { status } = useAuth();
  const autenticado = status === "autenticado" || PREVIA_SIN_LOGIN;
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
              {autenticado ? (
                <>
                  <Link href="/membresias" className="vf-cta-primary" data-testid="hero-pro">
                    <Crown size={15} aria-hidden />
                    ACTUALIZAR AHORA
                  </Link>
                  <Link href="/torneos" className="vf-cta-ghost" data-testid="hero-torneos">
                    <Swords size={15} aria-hidden />
                    Explorar torneos
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/registro" className="vf-cta-primary" data-testid="hero-registro">
                    CREAR CUENTA GRATIS
                  </Link>
                  <Link href="/entrar" className="vf-cta-ghost" data-testid="hero-entrar">
                    Iniciar sesión
                  </Link>
                </>
              )}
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
          {/* Columna izquierda: estado + 3 tarjetas verticales */}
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

          {/* Columna derecha: Tabla Top 5 de Rango */}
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

        {/* 3. Feed inferior en 3 columnas (Comunidad · Directos/Recargar · Pro/Temporada) */}
        <section className="vf-feed-grid" aria-label="Actividad del ecosistema">
          {/* Columna 1: Última publicación + Pixel Reveal */}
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

          {/* Columna 2: Streams en vivo + Recargar */}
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

          {/* Columna 3: Pasar a VANTS Pro + Temporada 4 */}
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
