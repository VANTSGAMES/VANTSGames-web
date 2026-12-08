import { useState } from "react";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { useAuth } from "@/lib/auth";
import { RANGOS, rangoDeXp, type Rango } from "@/lib/rangos";
import { VisorInsignia } from "@/components/Insignia3D";
import { EmblemaRango } from "@/components/EmblemaRango";
import { Empty, Skel, Section } from "@/components/ui-vants";
import { PodioRanked } from "@/components/PodioRanked";
import { RankingVants } from "./Vants";

/**
 * Rankeds VANTS: rangos por XP con emblemas 3D (motor de insignias V1, Three.js).
 * Escalera de rangos, tu rango actual (si has iniciado sesión) y el top por XP.
 */

const defVisor = (r: Rango) => ({ code: r.code, color: r.color, forma: "", icono: "", rareza: "RANGO" });

function MiRango({ onVer }: { onVer: (r: Rango) => void }) {
  const q = useApi<{ vants: { xp: number } }>("/int/progreso", { auth: true });
  if (q.isLoading) return <Skel />;
  const xp = q.data?.vants?.xp ?? 0;
  const e = rangoDeXp(xp);
  return (
    <div className="v4-mirango" data-testid="mi-rango">
      <button type="button" onClick={() => onVer(e.actual)} aria-label={"Ver " + e.actual.nombre + " en 3D"}><EmblemaRango code={e.actual.code} size={84} /></button>
      <div className="min-w-0 grid gap-2">
        <div className="eyebrow">Tu rango</div>
        <div className="d-2" style={{ color: e.actual.color }}>{e.actual.nombre}</div>
        <div className="barra-creditos" style={{ maxWidth: 420 }}><span style={{ width: `${Math.round(e.progreso * 100)}%` }} /></div>
        <div className="small muted num">{xp.toLocaleString("es-VE")} XP{e.siguiente ? ` · faltan ${e.faltan.toLocaleString("es-VE")} XP para ${e.siguiente.nombre}` : " · rango máximo"}</div>
      </div>
    </div>
  );
}

function TopXp() {
  const q = useApi<{ xp: { pos: number; nick: string; xp: number; pid?: string | null; equipo: { nombre: string } | null }[] }>("/int/ranking");
  const filas = (q.data?.xp || []).slice(0, 10);
  if (q.isLoading) return <Skel />;
  if (!filas.length) return <Empty code="rankeds · 0" title="Aún no hay jugadores con XP" text="Juega torneos y misiones para inaugurar la tabla." />;
  return (
    <ol className="panel overflow-hidden" data-testid="rankeds-top">
      {filas.map((f) => {
        const r = rangoDeXp(f.xp).actual;
        return (
          <li key={f.pos}>
            <Link href={f.pid ? "/u/" + f.pid : "/rankeds"} className="row" style={{ gridTemplateColumns: "2.2rem 40px 1fr auto" }}>
              <span className="num muted">#{f.pos}</span>
              <EmblemaRango code={r.code} size={36} />
              <span className="truncate font-semibold">{f.nick}{f.equipo ? <span className="muted small"> · {f.equipo.nombre}</span> : null}</span>
              <span className="text-right"><span className="num">{f.xp.toLocaleString("es-VE")} XP</span><br /><span className="small" style={{ color: r.color }}>{r.nombre}</span></span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

export default function Rankeds() {
  const { status } = useAuth();
  const [sel, setSel] = useState<Rango>(RANGOS[3]);
  return (
    <>
      <section className="v4-rk-hero">
        <div className="wrap grid gap-8 lg:grid-cols-[1.2fr_1fr] items-center py-12 md:py-16">
          <div>
            <div className="eyebrow">Rankeds VANTS</div>
            <h1 className="d-1 mt-3">Sube de <span style={{ color: "var(--rojo)" }}>rango</span></h1>
            <p className="lead mt-4">Ocho rangos, de Recluta a Leyenda VANTS. Ganas XP compitiendo en torneos, completando misiones y participando en la comunidad. Cada rango tiene su emblema 3D.</p>
            <div className="mt-6">
              {status === "autenticado" ? <MiRango onVer={setSel} /> : (
                <Link href="/perfil" className="btn btn-rojo">Inicia sesión para ver tu rango</Link>
              )}
            </div>
          </div>
          <div className="v4-rk-visor" style={{ "--c": sel.color } as React.CSSProperties}>
            <VisorInsignia key={sel.code} d={defVisor(sel)} size={300} />
            <div className="text-center">
              <div className="d-2" style={{ color: sel.color }}>{sel.nombre}</div>
              <div className="small muted num">Desde {sel.desde.toLocaleString("es-VE")} XP · arrastra para girarlo</div>
            </div>
          </div>
        </div>
      </section>

      <section className="wrap py-10">
        <div className="eyebrow mb-2">Escalera de rangos</div>
        <h2 className="d-2 mb-6">Ocho rangos, un <span style={{ color: "var(--rojo)" }}>camino</span></h2>
        <div className="v4-escalera" data-testid="rankeds-escalera">
          {RANGOS.map((r, i) => (
            <button key={r.code} type="button" className={"v4-peldano" + (sel.code === r.code ? " activo" : "")} onClick={() => setSel(r)} style={{ "--c": r.color } as React.CSSProperties} aria-pressed={sel.code === r.code}>
              <span className="num small muted">{String(i + 1).padStart(2, "0")}</span>
              <EmblemaRango code={r.code} size={64} />
              <span className="d-3" style={{ color: r.color }}>{r.nombre}</span>
              <span className="num small">{r.desde.toLocaleString("es-VE")} XP</span>
              <span className="small muted">{r.lema}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="wrap py-10 grid gap-8 lg:grid-cols-[1fr_1.2fr]">
        <div>
          <div className="eyebrow mb-2">Cómo se gana XP</div>
          <h2 className="d-2 mb-4">Cada partida <span style={{ color: "var(--rojo)" }}>cuenta</span></h2>
          <ul className="grid gap-3">
            {[
              ["Torneos", "Inscríbete y avanza en los torneos del circuito VANTS."],
              ["Misiones semanales", "Retos que se renuevan cada lunes en Comunidad."],
              ["Comunidad", "Participa en el foro, votaciones, eventos y en el Discord de VANTS."],
              ["Logros", "Desbloquea logros de FACEIT, VALORANT y de la plataforma."],
            ].map(([t, d]) => <li key={t} className="juntos"><strong className="small">{t}</strong><span className="small muted">{d}</span></li>)}
          </ul>
        </div>
        <div>
          <div className="eyebrow mb-2">Top por XP</div>
          <h2 className="d-2 mb-4">Los que más <span style={{ color: "var(--rojo)" }}>suben</span></h2>
          <TopXp />
        </div>
      </section>

      {/* Lo que antes era /ranked: podio y clasificación completa (FACEIT CS2 y XP de VANTS). */}
      <Section id="podio" eyebrow="Podio" title={<>Los mejores del <span style={{ color: "var(--rojo)" }}>circuito</span></>}>
        <PodioRanked />
      </Section>
      <Section id="clasificacion" eyebrow="VANTS Ranked" title="Clasificación de jugadores">
        <RankingVants embedded />
      </Section>
    </>
  );
}
