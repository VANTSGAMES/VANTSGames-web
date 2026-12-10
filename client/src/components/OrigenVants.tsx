import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { pub } from "@/lib/api";

/**
 * "De dónde nace VANTS": texto del club + el emblema VANTS en 3D (motor de
 * insignias V1, Three.js) girando dentro de un radar con barrido, anillos y blips.
 * Sin WebGL (o con "reducir movimiento") se muestra el logo en SVG.
 */
const motor = () => import("@/lib/insignia3d");

const REDES: [string, string, string][] = [
  ["Twitch", "https://www.twitch.tv/vantsgg", "brand/logo-twitch.svg"],
  ["YouTube", "https://www.youtube.com/@vantsgg", "brand/logo-youtube.svg"],
  ["Instagram", "https://www.instagram.com/vantsgames", "brand/logo-instagram.svg"],
  ["X (Twitter)", "https://x.com/vantsgg", "brand/logo-x.svg"],
  ["TikTok", "https://www.tiktok.com/@vantsgg", "brand/logo-tiktok.svg"],
  ["Discord", "https://discord.gg/7HdrQffZUj", "brand/logo-discord.png"],
  ["GitHub", "https://github.com/VANTSGAMES", "brand/logo-github.svg"],
];

function Radar() {
  const ref = useRef<HTMLDivElement>(null);
  const [sin3d, setSin3d] = useState(false);
  useEffect(() => {
    let vivo = true;
    let visor: { fin: () => void } | null = null;
    const el = ref.current;
    if (!el) return;
    // Carga diferida: el motor 3D solo se descarga cuando el radar entra en pantalla.
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      motor().then((m) => {
        if (!vivo || !ref.current) return;
        if (!m.webglDisponible()) { setSin3d(true); return; }
        visor = m.montarVisor(ref.current, "SOCIO", { arrastre: false, velocidad: 0.7, flotar: true });
      }).catch(() => setSin3d(true));
    }, { rootMargin: "200px" });
    io.observe(el);
    return () => { vivo = false; io.disconnect(); visor?.fin(); };
  }, []);
  return (
    <div className="v4-radar" aria-hidden data-testid="origen-radar">
      <i className="v4-esq tl" /><i className="v4-esq tr" /><i className="v4-esq bl" /><i className="v4-esq br" />
      <div className="v4-anillo a1" /><div className="v4-anillo a2" /><div className="v4-anillo a3" />
      <div className="v4-cruz" />
      <div className="v4-barrido" />
      <span className="v4-blip b1" /><span className="v4-blip b2" /><span className="v4-blip b3" />
      <div className="v4-nucleo">
        <div ref={ref} className="v4-logo3d">{sin3d && <img src={pub("brand/vants-emblema-v.png")} alt="" className="v4-logo-svg" style={{ objectFit: "contain" }} />}</div>
        <div className="v4-marca">VANTS <span>GAMES</span></div>
      </div>
    </div>
  );
}

export function OrigenVants() {
  return (
    <section id="origen" className="wrap py-14 md:py-20" data-testid="home-origen">
      <div className="grid gap-12 lg:grid-cols-[1.1fr_1fr] items-center">
        <div>
          <div className="eyebrow">El club</div>
          <h2 className="d-1 mt-3">De dónde nace <span style={{ color: "var(--rojo)" }}>VANTS</span></h2>
          <div className="grid gap-4 mt-6" style={{ maxWidth: "60ch" }}>
            <p className="lead">VANTS nació en Venezuela con una certeza: en Latinoamérica sobra talento y faltan lugares serios para competir. Empezamos jugando y organizando entre amigos; hoy somos la casa donde compite toda una comunidad.</p>
            <p className="muted">Torneos con reglas claras, un ranking calculado en servidor y herramientas propias —VANTS PC, Clipper y la app Android— para que cada jugador tenga las mismas oportunidades de demostrar lo que vale.</p>
          </div>
          <p className="mt-6 font-bold tracking-[0.18em] small" style={{ fontFamily: "var(--f-display)", textTransform: "uppercase" }}>
            Compite <span style={{ color: "var(--rojo)" }}>·</span> Conecta <span style={{ color: "var(--rojo)" }}>·</span> <span style={{ color: "var(--rojo)" }}>Domina</span>
          </p>
          <div className="flex flex-wrap gap-2 mt-6">
            {REDES.map(([n, href, ico]) => (
              <a key={n} href={href} target="_blank" rel="noopener noreferrer" className="pie-social" aria-label={"VANTS en " + n} style={{ width: 44, height: 44, borderRadius: 12 }}>
                <img src={pub(ico)} alt="" />
              </a>
            ))}
            <Link href="/patrocinadores" className="btn btn-ghost btn-sm" style={{ height: 44 }}>Patrocina a VANTS →</Link>
          </div>
        </div>
        <Radar />
      </div>
    </section>
  );
}
