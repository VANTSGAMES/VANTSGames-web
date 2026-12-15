import { Link } from "wouter";
import { ArrowRight, Radio, ShieldCheck, Swords, Trophy, Users } from "lucide-react";
import { pub } from "@/lib/api";
import { useDirectosLive } from "@/components/DirectosLive";
import { ArcLightFondo } from "@/components/ArcLightFondo";
import { ImagenPixelReveal } from "@/components/ImagenPixelReveal";
import { useAuth } from "@/lib/auth";
import { PREVIA_SIN_LOGIN } from "@/lib/previa";

/* ============================================================
   Inicio VANTS · v7 (Portada editorial oscura + Hyperiux
   arc-light sutil + Hyperiux image-pixel-reveal).
   Sin cajas demo ni datos repetidos de Torneos/Agenda:
   cada sección vive únicamente en su propia ruta.
   ============================================================ */

const JUEGOS_CIRCUITO = [
  { slug: "valorant", label: "VALORANT" },
  { slug: "cs2", label: "Counter-Strike 2" },
  { slug: "fortnite", label: "Fortnite" },
  { slug: "lol", label: "League of Legends" },
  { slug: "fc27", label: "EA FC 27" },
  { slug: "rocket-league", label: "Rocket League" },
] as const;

const PILARES = [
  {
    num: "01",
    titulo: "Competición oficial",
    texto: "Torneos con brackets verificados, ligas por división y copas abiertas todas las semanas.",
    to: "/torneos",
    cta: "Ir a Torneos",
    Icon: Trophy,
  },
  {
    num: "02",
    titulo: "Rendimiento real",
    texto: "Estadísticas de tus cuentas vinculadas, historial detallado y tabla global por temporada.",
    to: "/resumen",
    cta: "Ver Estadísticas",
    Icon: ShieldCheck,
  },
  {
    num: "03",
    titulo: "Escuadra y directos",
    texto: "Gestiona tu equipo, coordina tu plantilla y sigue la escena competitiva en vivo.",
    to: "/mi-equipo",
    cta: "Ir a Mi Equipo",
    Icon: Users,
  },
] as const;

export default function Home() {
  const { status } = useAuth();
  const autenticado = status === "autenticado" || PREVIA_SIN_LOGIN;
  const { liveCount } = useDirectosLive();

  return (
    <div className="v6-page" data-testid="home-v6">
      {/* Escenario principal a pantalla completa: Arc-Light obsidiana + Arena VANTS con ImagePixelReveal */}
      <section className="v6-hero v6-hero-full" data-testid="home-hero">
        <ArcLightFondo />

        <div className="v6-hero-inner">
          <div className="v6-stage-grid">
            {/* Columna izquierda: identidad editorial VANTS */}
            <div className="v6-stage-copy">
              <div className="v6-badge-row">
                <span className="v6-live-badge">
                  <span className="v6-dot" aria-hidden />
                  VANTS GAMES · TEMPORADA 4
                </span>
                {liveCount > 0 && (
                  <Link href="/en-vivo" className="v6-teal-pill">
                    <Radio size={12} aria-hidden /> {liveCount} en directo
                  </Link>
                )}
              </div>

              <h1 className="v6-hero-h1" data-testid="home-titular">
                <span>COMPITE.</span>
                <span>CONECTA.</span>
                <span className="v6-red">DOMINA.</span>
              </h1>

              <p className="v6-lead">
                La plataforma competitiva de esports desde Venezuela para Latinoamérica. Un solo ecosistema oscuro, rápido y diseñado para competir en serio.
              </p>

              <div className="v6-actions">
                {autenticado ? (
                  <>
                    <Link href="/torneos" className="v6-btn-primary" data-testid="hero-torneos">
                      <Swords size={16} aria-hidden />
                      Ir a Torneos
                    </Link>
                    <Link href="/perfil" className="v6-btn-secondary">
                      Mi Perfil
                    </Link>
                  </>
                ) : (
                  <>
                    <Link href="/registro" className="v6-btn-primary" data-testid="hero-registro">
                      Crear cuenta gratis <ArrowRight size={16} aria-hidden />
                    </Link>
                    <Link href="/entrar" className="v6-btn-secondary" data-testid="hero-entrar">
                      Iniciar sesión
                    </Link>
                  </>
                )}
              </div>

              <div className="v6-games-strip" aria-label="Juegos del circuito">
                {JUEGOS_CIRCUITO.map((g) => (
                  <Link key={g.slug} href={`/torneos?juego=${g.slug}`} className="v6-game-pill">
                    {g.label}
                  </Link>
                ))}
              </div>
            </div>

            {/* Columna derecha: Arena VANTS revelada con Hyperiux image-pixel-reveal */}
            <div className="v6-stage-visual" data-testid="home-arena-reveal">
              <div className="v6-arena-frame">
                <ImagenPixelReveal
                  src={pub("img/patrocinadores-arena.jpg")}
                  alt="Arena oficial de esports VANTS Games"
                  gridSize={20}
                  duration={1.3}
                  direction="down"
                  className="v6-arena-media"
                />
                <div className="v6-arena-scrim" aria-hidden="true" />

                <div className="v6-arena-top-tag">
                  <span>CIRCUITO LATAM · VANTS.CC</span>
                </div>

                <div className="v6-arena-footer">
                  <div className="v6-arena-brand">
                    <span className="v6-mascot-badge" data-testid="home-mascota">
                      <img
                        src={pub("img/mascota.webp")}
                        alt="Mascota oficial de VANTS"
                        width={42}
                        height={42}
                      />
                    </span>
                    <div>
                      <span className="v6-arena-kicker">ESCENARIO PRINCIPAL</span>
                      <strong className="v6-arena-title">ARENA VANTS S4</strong>
                    </div>
                  </div>
                  <img
                    src={pub("img/home-trofeo.webp")}
                    alt="Trofeo oficial VANTS"
                    className="v6-arena-trophy"
                    width={64}
                    height={76}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Franja visual inferior con ImagePixelReveal al hacer scroll */}
      <section className="v6-showcase" data-testid="home-showcase">
        <div className="v6-showcase-inner">
          <div className="v6-setup-frame">
            <ImagenPixelReveal
              src={pub("img/setup.webp")}
              alt="Setup competitivo VANTS"
              gridSize={22}
              duration={1.15}
              direction="right"
              className="v6-setup-media"
            />
            <div className="v6-setup-caption">
              <span>ECOSISTEMA COMPETITIVO</span>
              <strong>Diseñado para jugadores, capitanes y creadores.</strong>
            </div>
          </div>

          <div className="v6-pillars">
            {PILARES.map(({ num, titulo, texto, to, cta, Icon }) => (
              <Link key={num} href={to} className="v6-pillar">
                <div className="v6-pillar-ico">
                  <Icon size={18} aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="v6-pillar-num">{num}</span>
                  <h2 className="v6-pillar-title">{titulo}</h2>
                  <p className="v6-pillar-text">{texto}</p>
                </div>
                <span className="v6-pillar-go">
                  {cta} <ArrowRight size={14} aria-hidden />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
