import { useEffect, useId, useRef, useState } from "react";

/**
 * Emblemas metálicos y cristalinos de los 9 rangos VANTS:
 * Hierro → Bronce → Plata → Oro → Platino → Diamante → Maestro → Legend → Inmortal.
 * Vectoriales nítidos a cualquier resolución (24px en tabla hasta 180px en vitrina hero).
 */
export function EmblemaRango({
  code,
  size = 56,
  bloqueado = false,
}: {
  code: string;
  size?: number;
  bloqueado?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const key = code.toUpperCase();

  const glowColor =
    key === "RANGO BRONCE" ? "rgba(208,138,82,0.5)" :
    key === "RANGO PLATA" ? "rgba(208,218,229,0.48)" :
    key === "RANGO ORO" ? "rgba(245,192,68,0.58)" :
    key === "RANGO PLATINO" ? "rgba(63,224,197,0.58)" :
    key === "RANGO DIAMANTE" ? "rgba(168,85,247,0.68)" :
    key === "RANGO MAESTRO" ? "rgba(34,197,94,0.62)" :
    key === "RANGO LEGEND" ? "rgba(244,63,94,0.68)" :
    key === "RANGO INMORTAL" || key === "RANGO LEYENDA" ? "rgba(255,209,102,0.75)" :
    "rgba(148,163,184,0.35)";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        flexShrink: 0,
        filter: bloqueado ? "grayscale(1) opacity(0.45)" : `drop-shadow(0 6px 14px ${glowColor})`,
      }}
    >
      {/* HIERRO */}
      {(key === "RANGO HIERRO" || key === "RANGO RECLUTA") && (
        <>
          <defs>
            <linearGradient id={`${uid}-bg`} x1="18" y1="12" x2="82" y2="88" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#94a3b8" />
              <stop offset="45%" stopColor="#475569" />
              <stop offset="100%" stopColor="#1e293b" />
            </linearGradient>
            <linearGradient id={`${uid}-core`} x1="50" y1="22" x2="50" y2="78" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
          </defs>
          <polygon points="50,8 84,26 84,74 50,92 16,74 16,26" fill="#0f131a" stroke={`url(#${uid}-bg)`} strokeWidth="4" />
          <polygon points="22,32 34,26 34,74 22,68" fill="#334155" opacity="0.85" />
          <polygon points="78,32 66,26 66,74 78,68" fill="#334155" opacity="0.85" />
          <polygon points="50,18 68,50 50,82 32,50" fill={`url(#${uid}-bg)`} stroke="#cbd5e1" strokeWidth="1.5" />
          <polygon points="50,30 58,50 50,70 42,50" fill={`url(#${uid}-core)`} />
          <polygon points="50,30 58,50 50,50" fill="#f8fafc" opacity="0.55" />
        </>
      )}

      {/* BRONCE */}
      {key === "RANGO BRONCE" && (
        <>
          <defs>
            <linearGradient id={`${uid}-rim`} x1="15" y1="16" x2="85" y2="86" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#f3c699" />
              <stop offset="50%" stopColor="#c47a44" />
              <stop offset="100%" stopColor="#6b3a1a" />
            </linearGradient>
            <linearGradient id={`${uid}-in`} x1="50" y1="24" x2="50" y2="80" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#eab07d" />
              <stop offset="65%" stopColor="#9d5829" />
              <stop offset="100%" stopColor="#5c2f13" />
            </linearGradient>
          </defs>
          <polygon points="14,22 86,22 50,88" fill="#181210" stroke={`url(#${uid}-rim)`} strokeWidth="5.5" strokeLinejoin="round" />
          <polygon points="24,30 76,30 50,76" fill={`url(#${uid}-in)`} />
          <polygon points="24,30 50,30 50,76" fill="#ffd9b3" opacity="0.24" />
          <polygon points="36,37 64,37 50,62" fill="#2c170b" stroke="#f3c699" strokeWidth="1.6" />
          <polygon points="44,41 56,41 50,52" fill="#f5c694" />
        </>
      )}

      {/* PLATA */}
      {key === "RANGO PLATA" && (
        <>
          <defs>
            <linearGradient id={`${uid}-sv`} x1="12" y1="14" x2="88" y2="86" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="48%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#64748b" />
            </linearGradient>
            <linearGradient id={`${uid}-core`} x1="50" y1="20" x2="50" y2="80" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
          </defs>
          <polygon points="10,50 28,28 28,72" fill={`url(#${uid}-sv)`} opacity="0.85" />
          <polygon points="90,50 72,28 72,72" fill={`url(#${uid}-sv)`} opacity="0.85" />
          <polygon points="50,10 82,50 50,90 18,50" fill="#131822" stroke={`url(#${uid}-sv)`} strokeWidth="4.5" strokeLinejoin="round" />
          <polygon points="50,24 70,50 50,76 30,50" fill={`url(#${uid}-core)`} />
          <polygon points="50,24 70,50 50,50" fill="#ffffff" opacity="0.65" />
          <polygon points="50,37 60,50 50,63 40,50" fill="#1e293b" stroke="#ffffff" strokeWidth="1.5" />
        </>
      )}

      {/* ORO */}
      {key === "RANGO ORO" && (
        <>
          <defs>
            <linearGradient id={`${uid}-gd`} x1="16" y1="12" x2="84" y2="88" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fff4b8" />
              <stop offset="45%" stopColor="#f5c044" />
              <stop offset="100%" stopColor="#a16207" />
            </linearGradient>
            <linearGradient id={`${uid}-gcore`} x1="50" y1="22" x2="50" y2="78" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="55%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <polygon points="50,8 84,32 74,84 26,84 16,32" fill="#1b1508" stroke={`url(#${uid}-gd)`} strokeWidth="5" strokeLinejoin="round" />
          <polygon points="50,20 74,38 66,74 34,74 26,38" fill={`url(#${uid}-gcore)`} />
          <polygon points="50,20 74,38 50,52" fill="#fffbeb" opacity="0.55" />
          <polygon points="50,32 62,48 50,66 38,48" fill="#451a03" stroke="#fef08a" strokeWidth="1.6" />
          <polygon points="50,39 56,48 50,57 44,48" fill="#fde047" />
        </>
      )}

      {/* PLATINO */}
      {key === "RANGO PLATINO" && (
        <>
          <defs>
            <linearGradient id={`${uid}-pt`} x1="12" y1="12" x2="88" y2="88" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ccfbf1" />
              <stop offset="48%" stopColor="#2dd4bf" />
              <stop offset="100%" stopColor="#0f766e" />
            </linearGradient>
            <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#99f6e4" />
              <stop offset="60%" stopColor="#14b8a6" />
              <stop offset="100%" stopColor="#115e59" />
            </radialGradient>
          </defs>
          <polygon points="50,7 87,28 87,72 50,93 13,72 13,28" fill="#071b1c" stroke={`url(#${uid}-pt)`} strokeWidth="4.5" strokeLinejoin="round" />
          <polygon points="20,33 50,16 80,33 80,67 50,84 20,67" fill="none" stroke="#5eead4" strokeWidth="1.5" opacity="0.6" />
          <polygon points="50,22 72,50 50,78 28,50" fill={`url(#${uid}-glow)`} stroke="#ccfbf1" strokeWidth="1.8" />
          <polygon points="50,22 72,50 50,50" fill="#f0fdfa" opacity="0.55" />
          <polygon points="50,36 60,50 50,64 40,50" fill="#042f2e" stroke="#99f6e4" strokeWidth="1.4" />
        </>
      )}

      {/* DIAMANTE */}
      {key === "RANGO DIAMANTE" && (
        <>
          <defs>
            <linearGradient id={`${uid}-dm`} x1="12" y1="10" x2="88" y2="90" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#f3e8ff" />
              <stop offset="45%" stopColor="#a855f7" />
              <stop offset="100%" stopColor="#581c87" />
            </linearGradient>
            <linearGradient id={`${uid}-dc`} x1="50" y1="14" x2="50" y2="86" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#e9d5ff" />
              <stop offset="50%" stopColor="#9333ea" />
              <stop offset="100%" stopColor="#3b0764" />
            </linearGradient>
          </defs>
          <polygon points="8,50 26,24 22,50 26,76" fill={`url(#${uid}-dm)`} />
          <polygon points="92,50 74,24 78,50 74,76" fill={`url(#${uid}-dm)`} />
          <polygon points="50,6 84,50 50,94 16,50" fill="#140924" stroke={`url(#${uid}-dm)`} strokeWidth="4.5" strokeLinejoin="round" />
          <polygon points="50,18 72,50 50,82 28,50" fill={`url(#${uid}-dc)`} stroke="#e9d5ff" strokeWidth="1.5" />
          <polygon points="50,18 72,50 50,50" fill="#faf5ff" opacity="0.5" />
          <polygon points="50,32 61,50 50,68 39,50" fill="#1e1b2e" stroke="#d8b4fe" strokeWidth="1.8" />
          <polygon points="50,39 56,50 50,61 44,50" fill="#f5f3ff" />
        </>
      )}

      {/* MAESTRO (Emerald — replaces Ascendente) */}
      {key === "RANGO MAESTRO" && (
        <>
          <defs>
            <linearGradient id={`${uid}-ms`} x1="14" y1="10" x2="86" y2="90" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#dcfce7" />
              <stop offset="45%" stopColor="#22c55e" />
              <stop offset="100%" stopColor="#14532d" />
            </linearGradient>
            <linearGradient id={`${uid}-mc`} x1="50" y1="18" x2="50" y2="82" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#86efac" />
              <stop offset="55%" stopColor="#16a34a" />
              <stop offset="100%" stopColor="#052e16" />
            </linearGradient>
          </defs>
          <polygon points="10,44 28,22 24,52 30,76 14,64" fill="#94a3b8" stroke="#e2e8f0" strokeWidth="1.2" />
          <polygon points="90,44 72,22 76,52 70,76 86,64" fill="#94a3b8" stroke="#e2e8f0" strokeWidth="1.2" />
          <polygon points="50,8 78,34 72,78 50,92 28,78 22,34" fill="#071a10" stroke={`url(#${uid}-ms)`} strokeWidth="4.5" strokeLinejoin="round" />
          <polygon points="50,20 68,40 62,72 50,80 38,72 32,40" fill={`url(#${uid}-mc)`} stroke="#bbf7d0" strokeWidth="1.5" />
          <polygon points="50,20 68,40 50,52" fill="#f0fdf4" opacity="0.5" />
          <polygon points="50,34 59,48 50,66 41,48" fill="#dcfce7" />
        </>
      )}

      {/* LEGEND: escudo carmesí con alas y estrella de 4 puntas (misma familia que el resto) */}
      {key === "RANGO LEGEND" && (
        <>
          <defs>
            <linearGradient id={`${uid}-lg`} x1="14" y1="6" x2="86" y2="94" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffe4e6" />
              <stop offset="40%" stopColor="#fb7185" />
              <stop offset="75%" stopColor="#e11d48" />
              <stop offset="100%" stopColor="#7f1d1d" />
            </linearGradient>
            <linearGradient id={`${uid}-lc`} x1="50" y1="16" x2="50" y2="84" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fda4af" />
              <stop offset="50%" stopColor="#e11d48" />
              <stop offset="100%" stopColor="#4c0519" />
            </linearGradient>
            <linearGradient id={`${uid}-lw`} x1="6" y1="20" x2="30" y2="80" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#f1f5f9" />
              <stop offset="55%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
          </defs>
          {/* alas metálicas con filo carmesí */}
          <polygon points="6,40 26,16 22,48 30,74 12,64" fill={`url(#${uid}-lw)`} stroke="#fecdd3" strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="94,40 74,16 78,48 70,74 88,64" fill={`url(#${uid}-lw)`} stroke="#fecdd3" strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="12,46 24,30 22,50 26,66 16,60" fill="#e11d48" opacity="0.85" />
          <polygon points="88,46 76,30 78,50 74,66 84,60" fill="#e11d48" opacity="0.85" />
          {/* marco */}
          <polygon points="50,5 78,22 78,62 50,95 22,62 22,22" fill="#1c0610" stroke={`url(#${uid}-lg)`} strokeWidth="4.5" strokeLinejoin="round" />
          {/* cuerpo cristalino */}
          <polygon points="50,15 69,27 69,59 50,83 31,59 31,27" fill={`url(#${uid}-lc)`} stroke="#fecdd3" strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="50,15 69,27 50,46" fill="#fff1f2" opacity="0.45" />
          {/* estrella de 4 puntas */}
          <polygon points="50,26 55,44 72,49 55,54 50,72 45,54 28,49 45,44" fill="#1c0610" stroke="#ffe4e6" strokeWidth="1.6" strokeLinejoin="round" />
          <polygon points="50,36 52.6,46.4 62,49 52.6,51.6 50,62 47.4,51.6 38,49 47.4,46.4" fill="#fff1f2" />
          {/* gema superior */}
          <polygon points="50,1 54,7 50,12 46,7" fill="#ffe4e6" stroke="#e11d48" strokeWidth="1" />
        </>
      )}

      {/* INMORTAL (Apex Gold & White Radiant Crown — replaces Radiante) */}
      {(key === "RANGO INMORTAL" || key === "RANGO LEYENDA") && (
        <>
          <defs>
            <linearGradient id={`${uid}-im`} x1="14" y1="8" x2="86" y2="92" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="40%" stopColor="#fde68a" />
              <stop offset="75%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
            <linearGradient id={`${uid}-ic`} x1="50" y1="14" x2="50" y2="86" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fffbeb" />
              <stop offset="50%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <polygon points="8,42 26,18 22,56 32,82 14,68" fill={`url(#${uid}-im)`} />
          <polygon points="92,42 74,18 78,56 68,82 86,68" fill={`url(#${uid}-im)`} />
          <polygon points="50,6 78,28 72,78 50,94 28,78 22,28" fill="#181208" stroke={`url(#${uid}-im)`} strokeWidth="4.5" strokeLinejoin="round" />
          <polygon points="50,16 68,36 63,70 50,82 37,70 32,36" fill={`url(#${uid}-ic)`} stroke="#ffffff" strokeWidth="1.5" />
          <polygon points="34,58 38,34 50,46 62,34 66,58 50,70" fill="#1c1406" stroke="#fef3c7" strokeWidth="1.5" />
          <polygon points="50,24 56,36 50,44 44,36" fill="#ffffff" />
          <polygon points="44,54 50,46 56,54 50,64" fill="#fde047" />
        </>
      )}
    </svg>
  );
}

const DEPTH_LAYERS = [-10, -8, -6, -4, -2, 0, 2, 4, 6];

/**
 * Visor 3D interactivo para los 9 rangos VANTS: renderiza exactamente el mismo
 * emblema metálico/cristalino (Hierro → Inmortal) con grosor 3D real, doble cara,
 * giro automático suave y arrastre 360° con ratón o táctil.
 */
export function VisorRango3D({
  code,
  color,
  size = 184,
}: {
  code: string;
  color: string;
  size?: number;
}) {
  const [rot, setRot] = useState({ x: 8, y: -22 });
  const drag = useRef<{ active: boolean; x: number; y: number; rx: number; ry: number }>({
    active: false,
    x: 0,
    y: 0,
    rx: 8,
    ry: -22,
  });

  useEffect(() => {
    setRot({ x: 8, y: -22 });
  }, [code]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!drag.current.active) {
        setRot((r) => ({ x: r.x + (8 - r.x) * Math.min(1, dt * 2.5), y: (r.y + dt * 42) % 360 }));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { active: true, x: e.clientX, y: e.clientY, rx: rot.x, ry: rot.y };
  };

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current.active) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    setRot({
      x: Math.max(-42, Math.min(42, drag.current.rx - dy * 0.45)),
      y: drag.current.ry + dx * 0.75,
    });
  };

  const onUp = () => {
    drag.current.active = false;
  };

  return (
    <div
      className="v5-rk-3d-wrap"
      style={{ width: size, height: size, "--c": color } as React.CSSProperties}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      role="img"
      aria-label={`Emblema ${code} en 3D interactivo (arrastra para girar)`}
      data-testid={"visor-rango-3d-" + code.toLowerCase().replace(/\s+/g, "-")}
    >
      <div
        className="v5-rk-3d-coin"
        style={{
          width: size,
          height: size,
          transform: `rotateX(${rot.x.toFixed(1)}deg) rotateY(${rot.y.toFixed(1)}deg)`,
        }}
      >
        {DEPTH_LAYERS.map((z) => (
          <div
            key={z}
            className="v5-rk-3d-slice"
            style={{
              transform: `translateZ(${z}px)`,
              filter: "brightness(0.58) saturate(1.15)",
            }}
            aria-hidden="true"
          >
            <EmblemaRango code={code} size={size} />
          </div>
        ))}
        <div className="v5-rk-3d-face front" style={{ transform: "translateZ(8px)" }}>
          <EmblemaRango code={code} size={size} />
        </div>
        <div className="v5-rk-3d-face back" style={{ transform: "rotateY(180deg) translateZ(12px)" }}>
          <EmblemaRango code={code} size={size} />
        </div>
      </div>
    </div>
  );
}
