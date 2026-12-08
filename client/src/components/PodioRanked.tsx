import { useState } from "react";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { assetUrl } from "@/lib/api";
import { rangoDeXp } from "@/lib/rangos";
import { EmblemaRango } from "./EmblemaRango";
import { Skel } from "./ui-vants";

type Fila = { pos: number; nick: string; avatar: string | null; pid?: string | null; vants?: string | null; elo?: number | null; nivel?: number | null; xp?: number };

/** Podio del ranking (FACEIT o XP) con oro al centro y emblema de rango VANTS. */
export function PodioRanked() {
  const q = useApi<{ faceit: Fila[]; xp: Fila[] }>("/int/ranking");
  const [modo, setModo] = useState<"faceit" | "xp">("faceit");
  if (q.isLoading) return <Skel />;
  const filas = (modo === "faceit" ? q.data?.faceit : q.data?.xp) || [];
  const [p1, p2, p3] = filas;
  const orden = [p2, p1, p3].filter(Boolean) as Fila[];
  const valor = (f: Fila) => (modo === "faceit" ? (f.elo ? f.elo.toLocaleString("es-VE") + " ELO" : "—") : (f.xp || 0).toLocaleString("es-VE") + " XP");
  return (
    <div className="grid gap-4" data-testid="ranked-podio">
      <div className="tabs w-fit" role="tablist">
        {([["faceit", "FACEIT · CS2"], ["xp", "XP VANTS"]] as const).map(([v, l]) => <button key={v} role="tab" className="tab" aria-selected={modo === v} onClick={() => setModo(v)}>{l}</button>)}
      </div>
      {orden.length === 0 ? <p className="muted small">Aún no hay jugadores en esta clasificación.</p> : (
        <div className="v4-podio">
          {orden.map((f) => (
            <Link key={f.pos} href={f.pid ? "/u/" + f.pid : "/rankeds"} className={"v4-escalon p" + f.pos}>
              {f.avatar ? <img src={assetUrl(f.avatar) || f.avatar} alt="" className="v4-av" width={f.pos === 1 ? 88 : 68} height={f.pos === 1 ? 88 : 68} loading="lazy" />
                : <span className="v4-av v4-ini" style={{ width: f.pos === 1 ? 88 : 68, height: f.pos === 1 ? 88 : 68 }}>{f.nick.slice(0, 2).toUpperCase()}</span>}
              <div className="font-semibold truncate max-w-full">{f.vants || f.nick}</div>
              <div className="num small muted">{valor(f)}</div>
              {modo === "xp" && <EmblemaRango code={rangoDeXp(f.xp || 0).actual.code} size={34} />}
              <div className="v4-peana"><span className="num">#{f.pos}</span></div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
