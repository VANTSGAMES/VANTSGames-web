import { Link } from "wouter";
import { PageHead } from "@/components/ui-vants";
import { RANGOS } from "@/lib/rangos";
import { EmblemaRango } from "@/components/EmblemaRango";
import { usePasosGuia } from "@/components/GuiaAviso";

/**
 * Guía del jugador: primeros pasos tras registrarse. Con sesión iniciada marca
 * como hechos los pasos que la plataforma puede comprobar (cuenta, nombre
 * público, cuentas vinculadas y equipo).
 */
export default function Guia() {
  const { pasos, hechos } = usePasosGuia();
  return (
    <>
      <PageHead eyebrow="Guía del jugador" title={<>Tus primeros pasos en <span style={{ color: "var(--rojo)" }}>VANTS</span></>} lead="Sigue estos pasos y en unos minutos estarás compitiendo en el circuito. Los que ya completaste se marcan solos." />
      <div className="wrap grid gap-8 lg:grid-cols-[1.4fr_1fr] pb-16 items-start">
        <ol className="grid gap-3" data-testid="guia-pasos">
          {pasos.map((p, i) => (
            <li key={p.t} className={"v4-paso" + (p.hecho ? " hecho" : "")}>
              <span className="v4-paso-n">{p.hecho ? "✓" : String(i + 1).padStart(2, "0")}</span>
              <div className="grid gap-2 min-w-0">
                <div className="d-3">{p.t}</div>
                <p className="small muted">{p.d}</p>
                {!p.hecho && <Link href={p.href} className="link-arrow">{p.cta} →</Link>}
              </div>
            </li>
          ))}
        </ol>
        <aside className="panel panel-pad grid gap-4 lg:sticky lg:top-24">
          <div className="eyebrow">Tu avance</div>
          <div className="d-1 num">{hechos}<span className="muted" style={{ fontSize: "0.5em" }}>/{pasos.length}</span></div>
          <div className="barra-creditos"><span style={{ width: `${Math.round((hechos / pasos.length) * 100)}%` }} /></div>
          <p className="small muted">Completa la guía para empezar a sumar XP y subir de rango.</p>
          <div className="flex flex-wrap gap-2 items-center">
            {RANGOS.slice(0, 4).map((r) => <EmblemaRango key={r.code} code={r.code} size={44} />)}
            <Link href="/rankeds" className="link-arrow">Ver los 8 rangos →</Link>
          </div>
        </aside>
      </div>
    </>
  );
}
