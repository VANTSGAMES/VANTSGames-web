import { useState } from "react";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { assetUrl, pub } from "@/lib/api";
import { rangoDeXp } from "@/lib/rangos";
import { EmblemaRango } from "./EmblemaRango";
import { Skel, VANTS_LOGO_PNG } from "./ui-vants";

export type PodioJugador = {
  pos: number;
  nick: string;
  avatar: string | null;
  pid?: string | null;
  vants?: string | null;
  elo?: number | null;
  nivel?: number | null;
  xp?: number;
};

function CoronaIcon({ color }: { color: string }) {
  return (
    <svg width="22" height="16" viewBox="0 0 24 18" fill="none" aria-hidden="true">
      <path
        d="M2 14L4 4L9 9L12 2L15 9L20 4L22 14H2Z"
        fill={color}
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <rect x="3" y="15" width="18" height="2" rx="1" fill={color} />
    </svg>
  );
}

function EscudoPuesto({ pos }: { pos: 1 | 2 | 3 }) {
  const c =
    pos === 1
      ? { a: "#fff3b0", b: "#f59e0b", c: "#92400e", txt: "#1c1204" }
      : pos === 2
        ? { a: "#f8fafc", b: "#94a3b8", c: "#475569", txt: "#0f172a" }
        : { a: "#fde2c4", b: "#c47a44", c: "#6b3a1a", txt: "#1e1006" };
  return (
    <div className={`v5-pod-medalla p${pos}`} aria-hidden="true">
      <svg width="78" height="36" viewBox="0 0 96 44" fill="none">
        <path d="M12 10C18 22 26 28 38 30L34 36C20 33 10 24 4 12L12 10Z" fill={c.b} opacity="0.82" />
        <path d="M84 10C78 22 70 28 58 30L62 36C76 33 86 24 92 12L84 10Z" fill={c.b} opacity="0.82" />
        <polygon points="48,4 64,12 60,34 48,42 36,34 32,12" fill={c.b} stroke={c.a} strokeWidth="2" />
        <text x="48" y="28" textAnchor="middle" fill={c.txt} fontFamily="var(--f-display)" fontWeight="800" fontSize="18">
          {pos}
        </text>
      </svg>
    </div>
  );
}

/**
 * Tarjetas de podio Top 3 (estilo dorado / plata / bronce con corona y medalla alada).
 * Reutilizable dentro de Rankeds (TOP 3 DEL CIRCUITO) y en Sala.
 */
export function PodioTarjetas({
  filas,
  modo,
}: {
  filas: PodioJugador[];
  modo: "xp" | "faceit";
}) {
  const slots: { pos: 1 | 2 | 3; item: PodioJugador | null }[] = [
    { pos: 2, item: filas[1] || null },
    { pos: 1, item: filas[0] || null },
    { pos: 3, item: filas[2] || null },
  ];

  const valor = (f: PodioJugador) =>
    modo === "faceit"
      ? f.elo != null
        ? f.elo.toLocaleString("es-VE")
        : "—"
      : (f.xp || 0).toLocaleString("es-VE");
  const unidad = modo === "faceit" ? "ELO" : "PUNTOS";

  return (
    <div className="v5-podio-grid" data-testid="ranked-podio-cards">
      {slots.map(({ pos, item }) => {
        const crownColor = pos === 1 ? "#F5C044" : pos === 2 ? "#CBD5E1" : "#D08A52";
        if (!item) {
          return (
            <div key={pos} className={`v5-pod-card p${pos} vacio`}>
              <div className="v5-pod-crown opacity-40">
                <CoronaIcon color={crownColor} />
              </div>
              <div className="v5-pod-avatar vacio" aria-hidden="true">
                <span>#{pos}</span>
              </div>
              <div className="v5-pod-nick muted">Disponible</div>
              <div className="v5-pod-score muted">—</div>
              <div className="v5-pod-unit">{unidad}</div>
              <EscudoPuesto pos={pos} />
            </div>
          );
        }

        const nick = item.vants || item.nick;
        const avatar = item.avatar ? assetUrl(item.avatar) || item.avatar : null;
        const rango = modo === "xp" ? rangoDeXp(item.xp || 0).actual : null;
        const inner = (
          <>
            <div className="v5-pod-crown">
              <CoronaIcon color={crownColor} />
            </div>
            <div className="v5-pod-avatar">
              {avatar ? (
                <img src={avatar} alt={nick} loading="lazy" referrerPolicy="no-referrer" />
              ) : (
                <img src={pub(VANTS_LOGO_PNG)} alt={nick} style={{ width: "68%", height: "68%", objectFit: "contain" }} loading="lazy" />
              )}
            </div>
            <div className="v5-pod-nick" title={nick}>{nick}</div>
            <div className="v5-pod-score num">{valor(item)}</div>
            <div className="v5-pod-unit">{unidad}</div>
            {rango && (
              <div className="v5-pod-rango">
                <EmblemaRango code={rango.code} size={20} />
                <span style={{ color: rango.color }}>{rango.nombre}</span>
              </div>
            )}
            <EscudoPuesto pos={pos} />
          </>
        );

        return item.pid ? (
          <Link key={pos} href={"/u/" + item.pid} className={`v5-pod-card p${pos}`}>
            {inner}
          </Link>
        ) : (
          <div key={pos} className={`v5-pod-card p${pos}`}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}

/** Podio standalone (usado en Sala y donde se requiera selector FACEIT / XP). */
export function PodioRanked() {
  const q = useApi<{ faceit: PodioJugador[]; xp: PodioJugador[] }>("/int/ranking");
  const [modo, setModo] = useState<"xp" | "faceit">("xp");
  if (q.isLoading) return <Skel />;
  const filas = (modo === "faceit" ? q.data?.faceit : q.data?.xp) || [];
  return (
    <div className="grid gap-4" data-testid="ranked-podio">
      <div className="tabs w-fit" role="tablist">
        {([["xp", "XP VANTS"], ["faceit", "FACEIT · CS2"]] as const).map(([v, l]) => (
          <button key={v} role="tab" className="tab" aria-selected={modo === v} onClick={() => setModo(v)}>
            {l}
          </button>
        ))}
      </div>
      <div className="v5-podio-standalone">
        <PodioTarjetas filas={filas} modo={modo} />
      </div>
    </div>
  );
}
