import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "wouter";
import { useProgresoJuegos, type Progreso } from "@/pages/Juegos";
import { cargarAgentes, clave, type AgenteArte } from "@/lib/valorantArte";
import "./panel-valorant-inicio.css";

/**
 * Panel VALORANT del Inicio de vants.cc: el mismo «Resumen» que abre VANTS PC
 * (agente principal, últimas partidas, resumen competitivo, rango y rango máximo).
 * Datos reales de /int/progreso; sin datos muestra guiones, nunca cifras inventadas.
 */

type Valo = Progreso["valorant"];
type Partida = Valo["partidas"][number];
interface Resumen { nombre: string; partidas: number; victorias: number; kills: number; muertes: number; acs: number[] }

const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : null);
const media = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const num = (v: number | null | undefined, dec = 0, suf = "") =>
  v == null || Number.isNaN(v) ? "—" : v.toLocaleString("es-VE", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;

function porAgente(partidas: Partida[]): Resumen[] {
  const m = new Map<string, Resumen>();
  for (const p of partidas) {
    if (!p.agente) continue;
    const a = m.get(clave(p.agente)) || { nombre: p.agente, partidas: 0, victorias: 0, kills: 0, muertes: 0, acs: [] };
    a.partidas++;
    if (p.victoria) a.victorias++;
    a.kills += p.kills;
    a.muertes += p.muertes;
    if (p.acs != null) a.acs.push(p.acs);
    m.set(clave(p.agente), a);
  }
  return [...m.values()].sort((a, b) => b.partidas - a.partidas || b.victorias - a.victorias);
}

function Anillo({ valor }: { valor: number | null }) {
  const r = 34, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, valor ?? 0));
  return (
    <div className="vx-anillo grande">
      <svg viewBox="0 0 84 84" aria-hidden="true">
        <circle cx="42" cy="42" r={r} className="vx-anillo-fondo" />
        <circle cx="42" cy="42" r={r} className="vx-anillo-valor" style={{ stroke: "#1fd3a4" }} strokeDasharray={`${(v / 100) * c} ${c}`} transform="rotate(-90 42 42)" />
      </svg>
      <div><small>% victorias</small><strong>{num(valor, 1, "%")}</strong></div>
    </div>
  );
}

function Img({ src, className, texto }: { src?: string | null; className: string; texto: string }) {
  const [fallo, setFallo] = useState(false);
  useEffect(() => setFallo(false), [src]);
  if (src && !fallo) return <img className={className} src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFallo(true)} />;
  return <span className={className + " vx-sin-arte"} aria-hidden="true">{texto.slice(0, 2).toUpperCase()}</span>;
}

const Vacio = ({ children }: { children: ReactNode }) => <p className="vx-vacio">{children}</p>;
const Cab = ({ titulo, children }: { titulo: string; children?: ReactNode }) => <div className="vx-cab"><h3>{titulo}</h3>{children}</div>;
const Kpi = ({ k, v, tono }: { k: string; v: ReactNode; tono?: string }) => (
  <div className={"vx-kpi" + (tono ? " " + tono : "")}><small>{k}</small><strong>{v}</strong></div>
);

export function PanelValorantInicio() {
  const q = useProgresoJuegos();
  const v: Valo | null = q.data?.valorant ?? null;
  const cargando = q.isLoading;
  const [agentes, setAgentes] = useState<AgenteArte[]>([]);
  useEffect(() => { void cargarAgentes().then(setAgentes); }, []);

  const partidas: Partida[] = v?.partidas || [];
  const lista = useMemo(() => porAgente(partidas), [partidas]);
  const mapaArte = useMemo(() => new Map(agentes.map((a) => [clave(a.nombre), a])), [agentes]);
  const arte = (n: string | null) => (n ? mapaArte.get(clave(n)) : undefined);

  const s = v?.stats || {};
  const ultimas = partidas.reduce((t, p) => ({ k: t.k + p.kills, d: t.d + p.muertes, a: t.a + p.asistencias, w: t.w + (p.victoria ? 1 : 0) }), { k: 0, d: 0, a: 0, w: 0 });
  // Con la cuenta de Riot conectada, el servidor manda totales de todo el historial leído.
  const conTotales = v?.fuente === "riot" && s.kills != null && s.muertes != null;
  const tot = conTotales ? { k: s.kills ?? 0, d: s.muertes ?? 0, a: s.asistencias ?? 0, w: ultimas.w } : ultimas;
  const comp = v?.competitivas ?? null;
  const vic = v?.victorias ?? null;
  const winRate = conTotales && s.winrate != null ? s.winrate : comp && vic != null ? pct(vic, comp) : pct(tot.w, partidas.length);
  const ganadas = vic ?? tot.w;
  const perdidas = conTotales && s.derrotas != null ? s.derrotas : comp != null && vic != null ? comp - vic : partidas.length - tot.w;
  const kd = s.kd ?? (tot.d ? tot.k / tot.d : null);
  const acsMedio = media(partidas.map((p) => p.acs).filter((x): x is number => x != null));
  const sinPartidas = cargando ? "Cargando tus partidas…" : "Sin partidas recientes. Conecta tu cuenta de Riot para importarlas.";
  const conectado = v?.fuente === "riot";

  const top = lista[0];
  const topArte = top ? arte(top.nombre) : undefined;

  return (
    <section className="vx vx-inicio" data-testid="inicio-valorant" aria-label="Tu VALORANT">
      {!cargando && !conectado && (
        <div className="vx-card vx-conectar">
          <div>
            <strong>Conecta tu cuenta de Riot</strong>
            <p>Tus partidas, agentes, mapas y rango de VALORANT aparecerán aquí. Es opcional y puedes desconectarla cuando quieras.</p>
          </div>
          <Link href="/riot" className="btn btn-rojo" data-testid="inicio-conectar-riot">Conectar con Riot</Link>
        </div>
      )}

      <div className="vx-resumen">
        <section className="vx-card vx-heroe">
          <div className="vx-heroe-txt">
            <small className="vx-eti">AGENTE PRINCIPAL</small>
            {top ? (
              <>
                <h2 className="vx-nombre">{top.nombre.toUpperCase()} <span>{top.partidas} PARTIDAS RECIENTES</span></h2>
                <hr />
                <div className="vx-fila-cifras">
                  <Kpi k="% victorias" v={num(pct(top.victorias, top.partidas), 1, "%")} />
                  <Kpi k="K/D" v={num(top.muertes ? top.kills / top.muertes : null, 2)} />
                  <Kpi k="ACS medio" v={num(media(top.acs), 0)} />
                </div>
                {topArte && topArte.habilidades.length > 0 && (
                  <>
                    <small className="vx-sub">Habilidades</small>
                    <div className="vx-habs-mini">
                      {topArte.habilidades.map((h) => (
                        <span key={h.slot + h.nombre} title={h.nombre}><Img className="vx-hab-mini" src={h.icono} texto={h.slot} /><b>{h.slot}</b></span>
                      ))}
                    </div>
                  </>
                )}
              </>
            ) : (
              <Vacio>{cargando ? "Cargando tus partidas…" : "Juega competitivas para ver tu agente principal."}</Vacio>
            )}
          </div>
          {top && <Img className="vx-heroe-arte" src={topArte?.retrato} texto={top.nombre} />}
        </section>

        <div className="vx-secundarios">
          {[1, 2].map((i) => {
            const a = lista[i];
            return (
              <section key={i} className={"vx-card vx-agente-mini" + (i === 2 ? " alt" : "")}>
                {a ? (
                  <>
                    <div><h4>{a.nombre.toUpperCase()}</h4><small>% victorias</small><strong>{num(pct(a.victorias, a.partidas), 2, "%")}</strong></div>
                    <Img className="vx-agente-mini-arte" src={arte(a.nombre)?.retrato} texto={a.nombre} />
                  </>
                ) : (
                  <Vacio>Sin más agentes recientes</Vacio>
                )}
              </section>
            );
          })}
        </div>

        <section className="vx-card vx-ultimas">
          <Cab titulo="ÚLTIMAS PARTIDAS"><Link href="/progreso" className="vx-link">Ver todas</Link></Cab>
          <small className="vx-grupo"><i /> RECIENTES</small>
          {partidas.length === 0 ? <Vacio>{sinPartidas}</Vacio> : (
            <ul className="vx-lista">
              {partidas.slice(0, 8).map((p, i) => (
                <li key={p.id || i} className={p.victoria ? "gana" : "pierde"}>
                  <Img className="vx-ico-agente" src={arte(p.agente)?.icono} texto={p.agente || "?"} />
                  <div className="vx-lista-mapa"><strong>{(p.mapa || "—").toUpperCase()}</strong><span>{p.marcador || (p.victoria ? "Victoria" : "Derrota")}</span></div>
                  <div className="vx-lista-kda"><small>K / D / A</small><strong>{p.kills} / {p.muertes} / {p.asistencias}</strong></div>
                  {v?.icono ? <img className="vx-rango-mini" src={v.icono} alt="" /> : <span className="vx-rango-mini vx-sin-arte" aria-hidden="true" />}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="vx-card vx-overview">
          <Cab titulo="RESUMEN COMPETITIVO"><span className="vx-pill">{v?.region ? `COMPETITIVO · ${v.region.toUpperCase()}` : "COMPETITIVO"}</span></Cab>
          <div className="vx-overview-top">
            <Anillo valor={winRate} />
            <div className="vx-wl gana"><strong>{num(ganadas)}</strong> VICTORIAS</div>
            <div className="vx-wl pierde"><strong>{num(perdidas)}</strong> DERROTAS</div>
          </div>
          <div className="vx-kpis3">
            <Kpi k="Kills" v={num(tot.k)} tono="barra" />
            <Kpi k="% headshot" v={num(s.hs ?? null, 1, "%")} tono="barra" />
            <Kpi k="Muertes" v={num(tot.d)} tono="barra" />
            <Kpi k="K/D" v={num(kd, 2)} tono="barra" />
            <Kpi k="Asistencias" v={num(tot.a)} tono="barra" />
            <Kpi k="ACS medio" v={num(acsMedio, 0)} tono="barra" />
          </div>
        </section>

        <div className="vx-rangos">
          <section className="vx-card vx-rango">
            <small className="vx-eti">RANGO</small>
            {v?.icono ? <img src={v.icono} alt="" /> : <span className="vx-rango-sin" aria-hidden="true" />}
            <strong>{(v?.tier || "Sin rango").toUpperCase()}</strong>
            {v?.rr != null && <span>{v.rr} RR</span>}
          </section>
          <section className="vx-card vx-pico">
            <small className="vx-eti">RANGO MÁXIMO</small>
            <strong>{(v?.pico || "—").toUpperCase()}</strong>
            <span>Logros {v?.logros ? `${v.logros.conseguidos}/${v.logros.total}` : "—"}</span>
          </section>
        </div>
      </div>
    </section>
  );
}
