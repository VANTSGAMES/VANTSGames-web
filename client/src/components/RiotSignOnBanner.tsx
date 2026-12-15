import { Link } from "wouter";
import { CheckCircle2, ChevronRight, Lock, ShieldCheck, Unlink } from "lucide-react";
import { pub } from "@/lib/api";
import { obtenerTemaJuego } from "@/lib/juegoArte";

interface RiotSignOnBannerProps {
  /** Variante visual: "guest" para portada pública sin sesión, "dashboard" para inicio autenticado. */
  variant?: "guest" | "dashboard";
}

const PILARES_RIOT = [
  {
    Icon: CheckCircle2,
    titulo: "100% Opt-in vía auth.riotgames.com",
    detalle: "Solo importamos estadísticas de VALORANT (account-v1, val-match-v1, val-content-v1) de jugadores que vinculan su cuenta voluntariamente.",
  },
  {
    Icon: Lock,
    titulo: "Gratis y sin ventajas en partida",
    detalle: "Los datos de Riot son gratuitos para todos. Cero scouting de rivales, cero calculadoras de MMR/ELO y cero APIs no oficiales.",
  },
  {
    Icon: Unlink,
    titulo: "Desconexión y borrado inmediato",
    detalle: "Puedes desvincular tu cuenta de Riot cuando quieras desde /riot y eliminamos tus partidas importadas de VANTS.",
  },
] as const;

export function RiotSignOnBanner({ variant = "guest" }: RiotSignOnBannerProps) {
  const valo = obtenerTemaJuego("valorant");
  const esInvitado = variant === "guest";

  const card = (
    <div
      className="relative overflow-hidden rounded-2xl border border-[#ff4655]/35 bg-[#111113] p-6 md:p-8"
      data-testid="home-riot-rso"
    >
      {/* Fondo sutil con arte oficial de VALORANT */}
      <img
        src={pub(valo.banner.src)}
        alt=""
        aria-hidden="true"
        loading="lazy"
        style={{ objectPosition: valo.banner.objectPosition }}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0a0a0b]/95 via-[#0a0a0b]/88 to-[#111113]/75"
      />

      <div className="relative z-10 grid gap-6 lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ff4655]/45 bg-[#ff4655]/15 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.09em] text-[#ff6b78]">
              <ShieldCheck size={13} aria-hidden />
              VALORANT · Riot Sign On (Opt-In)
            </span>
            <span className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white/70">
              Oficial · Gratis para todos
            </span>
          </div>

          <h2 className="m-0 text-2xl font-black uppercase tracking-tight text-white md:text-3xl">
            Conecta tu cuenta de <span className="text-[#ff4655]">Riot Games</span>
          </h2>

          <p className="m-0 max-w-2xl text-sm leading-relaxed text-white/75">
            Vincula tu Riot ID de forma oficial y opcional mediante{" "}
            <strong className="text-white">Riot Sign On (auth.riotgames.com)</strong> para mostrar tu historial y
            estadísticas reales de VALORANT en tu perfil competitivo de VANTS.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/riot"
              className="inline-flex items-center gap-2 rounded-lg bg-[#ff0d2e] px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.08em] text-white transition hover:bg-[#ff2744]"
              data-testid="home-riot-cta"
            >
              <ShieldCheck size={15} aria-hidden />
              Conectar con Riot
              <ChevronRight size={14} aria-hidden />
            </Link>
            <Link
              href="/riot#english"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-white/85 transition hover:border-white/30 hover:text-white"
              data-testid="home-riot-info"
            >
              Cómo funciona y privacidad (ES / EN)
            </Link>
          </div>
        </div>

        <ul className="m-0 grid list-none gap-3 p-0">
          {PILARES_RIOT.map(({ Icon, titulo, detalle }) => (
            <li
              key={titulo}
              className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-[#0a0a0b]/75 p-3.5 backdrop-blur-sm"
            >
              <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#ff4655]/15 text-[#ff6b78]">
                <Icon size={15} aria-hidden />
              </span>
              <div className="min-w-0">
                <strong className="block text-xs font-bold text-white">{titulo}</strong>
                <p className="m-0 mt-0.5 text-xs leading-relaxed text-white/65">{detalle}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <p className="relative z-10 m-0 mt-5 border-t border-white/[0.08] pt-3.5 text-[11px] leading-relaxed text-white/50">
        VANTS isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or opinions of Riot Games or anyone
        officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties
        are trademarks or registered trademarks of Riot Games, Inc.
      </p>
    </div>
  );

  if (esInvitado) {
    return (
      <section className="vg-sec vg-dark !py-10" aria-label="Conectar con Riot Games">
        <div className="vg-wrap">{card}</div>
      </section>
    );
  }

  return (
    <section className="vf-section vf-scroll-reveal" aria-label="Conectar con Riot Games">
      {card}
    </section>
  );
}
