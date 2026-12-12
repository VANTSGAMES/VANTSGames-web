import { useEffect, useMemo, useState } from "react";
import { Ico } from "@/components/Ico";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { cargarCatalogo, clave, type Catalogo } from "@/launcher/valorantCatalogo";
import "./perfil-ficha.css";

/**
 * Historial de partidas de VALORANT (diseño «Match History»), con las partidas que
 * VANTS lee de la API oficial de Riot. Solo datos reales: lo que Riot no da (RR, MVP) no se muestra.
 */

interface Partida {
  id?: string; fecha?: string | null; cola?: string; competitiva?: boolean;
  mapa: string | null; agente: string | null; victoria: boolean; empate?: boolean; marcador: string | null;
  tier?: number; kills: number; muertes: number; asistencias: number; acs: number | null;
  rondas?: number; dano?: number; headshots?: number; disparos?: number; primeras?: number;
}
interface DatosValorant { fuente?: string; riot?: string | null; partidas?: Partida[] }

const ICONO_MODO: Record<string, string> = { competitivo: "m-competitivo", normal: "m-unrated", dm: "m-deathmatch", spike: "m-spikerush", escalada: "m-escalada" };
const MODOS: { k: string; t: string; colas: string[] | null }[] = [
  { k: "todas", t: "Todas", colas: null },
  { k: "competitivo", t: "Competitivo", colas: ["competitive"] },
  { k: "normal", t: "Sin clasificar", colas: ["unrated"] },
  { k: "dm", t: "Deathmatch", colas: ["deathmatch", "hurm"] },
  { k: "spike", t: "Spike Rush", colas: ["spikerush"] },
  { k: "escalada", t: "Escalada", colas: ["ggteam"] },
];
const NOMBRE_COLA: Record<string, string> = {
  competitive: "Competitivo", unrated: "Sin clasificar", deathmatch: "Deathmatch", hurm: "Duelo por equipos",
  spikerush: "Spike Rush", ggteam: "Escalada", swiftplay: "Swiftplay", premier: "Premier", onefa: "Réplica", snowball: "Guerra de bolas",
};
const iconoTier = (id?: number) => (id && id > 2 ? `https://media.valorant-api.com/competitivetiers/03621f52-342b-cf4e-4f86-9350a49c6d04/${id}/largeicon.png` : null);
const num = (v: number | null | undefined, dec = 0, suf = "") =>
  v == null || Number.isNaN(v) ? "—" : v.toLocaleString("es-VE", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
function hace(iso?: string | null) {
  if (!iso) return null;
  const s = (new Date(iso).getTime() - Date.now()) / 1000;
  if (Number.isNaN(s)) return null;
  const a = Math.abs(s);
  if (a < 3600) return rtf.format(Math.round(s / 60), "minute");
  if (a < 86400) return rtf.format(Math.round(s / 3600), "hour");
  if (a < 86400 * 30) return rtf.format(Math.round(s / 86400), "day");
  return new Date(iso).toLocaleDateString("es-VE", { day: "numeric", month: "short", year: "numeric" });
}

function Anillo({ pct }: { pct: number | null }) {
  const r = 70, c = 2 * Math.PI * r, f = pct == null ? 0 : Math.max(0, Math.min(100, pct)) / 100;
  return (
    <svg viewBox="0 0 180 180" className="hp-anillo" role="img" aria-label={"Porcentaje de victorias: " + num(pct, 1, "%")}>
      <defs><linearGradient id="hp-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2ee6d6" /><stop offset="1" stopColor="#1fa3ff" /></linearGradient></defs>
      <circle cx="90" cy="90" r={r} className="hp-anillo-fondo" />
      {f > 0 && <circle cx="90" cy="90" r={r} className="hp-anillo-valor" stroke="url(#hp-g)" strokeDasharray={`${c * f} ${c}`} transform="rotate(-90 90 90)" />}
      <text x="90" y="74" textAnchor="middle" className="hp-anillo-t">% Victorias</text>
      <text x="90" y="104" textAnchor="middle" className="hp-anillo-v">{num(pct, 1, "%")}</text>
    </svg>
  );
}

export default function HistorialPartidas() {
  const q = useApi<{ valorant?: DatosValorant }>("/int/valorant", { auth: true });
  const [cat, setCat] = useState<Catalogo>({ agentes: [], armas: [], mapas: [] });
  useEffect(() => { void cargarCatalogo().then(setCat); }, []);
  const [modo, setModo] = useState("todas");
  const [fAgente, setFAgente] = useState("");
  const [fMapa, setFMapa] = useState("");

  const todas = q.data?.valorant?.partidas || [];
  const agente = (n: string | null) => (n ? cat.agentes.find((a) => clave(a.nombre) === clave(n)) : undefined);
  const mapaCat = (n: string | null) => (n ? cat.mapas.find((m) => clave(m.nombre) === clave(n)) : undefined);
  const opcionesAgente = useMemo(() => Array.from(new Set(todas.map((p) => p.agente).filter(Boolean) as string[])).sort(), [todas]);
  const opcionesMapa = useMemo(() => Array.from(new Set(todas.map((p) => p.mapa).filter(Boolean) as string[])).sort(), [todas]);
  const colas = MODOS.find((m) => m.k === modo)?.colas ?? null;
  const lista = todas.filter((p) => (!colas || colas.includes(p.cola || "")) && (!fAgente || p.agente === fAgente) && (!fMapa || p.mapa === fMapa));

  const v = lista.filter((p) => p.victoria).length;
  const d = lista.filter((p) => !p.victoria && !p.empate).length;
  const k = lista.reduce((t, p) => t + p.kills, 0), m = lista.reduce((t, p) => t + p.muertes, 0);
  const acsL = lista.map((p) => p.acs).filter((x): x is number => x != null);
  const winRate = v + d ? (v / (v + d)) * 100 : null;
  const kd = m ? k / m : lista.length ? k : null;
  const acs = acsL.length ? acsL.reduce((a, b) => a + b, 0) / acsL.length : null;
  const porAgente = Object.entries(lista.reduce<Record<string, number>>((o, p) => { if (p.agente) o[p.agente] = (o[p.agente] || 0) + 1; return o; }, {}))
    .sort((a, b) => b[1] - a[1]).slice(0, 3);
  const cargando = q.isLoading;
  const fuente = q.data?.valorant?.fuente;
  const sinRiot = !cargando && fuente !== "riot";

  return (
    <div className="wrap pn-wrap pt-8 pb-16" data-testid="historial-partidas">
      <nav className="hp-modos" aria-label="Modo de juego">
        {MODOS.map((x) => (
          <button key={x.k} type="button" className={"hp-modo" + (modo === x.k ? " on" : "")} aria-pressed={modo === x.k} onClick={() => setModo(x.k)}>{ICONO_MODO[x.k] && <Ico n={ICONO_MODO[x.k]} className="hp-modo-ico" />}{x.t}</button>
        ))}
      </nav>

      <div className="hp-cab">
        <h1 className="hp-titulo"><Ico n="t-historial" className="vi-titulo" />Historial de partidas</h1>
        <span className="hp-chip">{todas.length ? `Últimas ${todas.length} partidas leídas de Riot` : "VALORANT"}</span>
        <div className="hp-filtros">
          <select value={fAgente} onChange={(e) => setFAgente(e.target.value)} aria-label="Filtrar por agente" data-testid="filtro-agente">
            <option value="">Todos los agentes</option>
            {opcionesAgente.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <select value={fMapa} onChange={(e) => setFMapa(e.target.value)} aria-label="Filtrar por mapa" data-testid="filtro-mapa">
            <option value="">Todos los mapas</option>
            {opcionesMapa.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
      </div>

      <div className="hp-grid">
        <section className="pn-caja hp-resumen">
          <div className="hp-caja-cab"><h2>Resumen</h2><small>{MODOS.find((x) => x.k === modo)?.t}</small></div>
          <div className="hp-resumen-top">
            <Anillo pct={winRate} />
            <div className="hp-kpis">
              <div className="hp-kpi"><Ico n="m-competitivo" className="hp-kpi-ico" /><small>Partidas jugadas</small><b className="num">{lista.length || "—"}</b></div>
              <div className="hp-kpi"><Ico n="subir-bajar" className="hp-kpi-ico" /><small>Victorias / derrotas</small><b className="num">{v + d ? <><span className="gana">{v}V</span> / <span className="pierde">{d}D</span></> : "—"}</b></div>
            </div>
          </div>
          <div className="hp-kpis dos">
            <div className="hp-kpi"><Ico n="k-calavera" className="hp-kpi-ico" /><small>K/D</small><b className="num">{num(kd, 2)}</b></div>
            <div className="hp-kpi"><Ico n="k-mira" className="hp-kpi-ico" /><small>ACS medio</small><b className="num">{num(acs)}</b></div>
          </div>
          <h3 className="pn-sub">Agentes más jugados</h3>
          {porAgente.length ? (
            <div className="hp-agentes">
              {porAgente.map(([n, c], i) => {
                const ag = agente(n), p = (c / lista.length) * 100;
                return (
                  <div key={n} className="hp-agente">
                    <div className="hp-agente-fila">
                      {ag?.icono ? <img src={ag.icono} alt={n} title={n} /> : <span className="hp-agente-hueco" />}
                      <b className={"num t" + i}>{num(p, 0, "%")}</b>
                    </div>
                    <div className="hp-barra"><span className={"t" + i} style={{ width: p + "%" }} /></div>
                  </div>
                );
              })}
            </div>
          ) : <p className="pn-vacio">—</p>}
        </section>

        <section className="pn-caja hp-partidas">
          <div className="hp-caja-cab"><h2>Partidas recientes</h2><small>{lista.length ? `${lista.length} ${lista.length === 1 ? "partida" : "partidas"}` : ""}</small></div>
          {cargando ? <p className="pn-vacio">Cargando tus partidas…</p>
            : sinRiot ? (
              <p className="pn-vacio">
                {fuente && fuente !== "pendiente" ? "Tu rango ya llega a VANTS, pero el historial necesita que conectes tu cuenta con «Conectar con Riot»: así VANTS lee tus partidas con la API oficial de Riot. " : "VANTS lee tus partidas con la API oficial de Riot. "}
                <Link href="/riot">Conectar con Riot →</Link>
              </p>
            )
            : !todas.length ? <p className="pn-vacio">Tu cuenta de Riot está conectada, pero aún no hay partidas leídas. Se actualizan solas cada cierto tiempo.</p>
            : !lista.length ? <p className="pn-vacio">No hay partidas con estos filtros.</p>
            : (
              <ul className="hp-lista">
                {lista.map((p, i) => {
                  const ag = agente(p.agente), mp = mapaCat(p.mapa), tier = iconoTier(p.tier);
                  const hs = p.disparos ? ((p.headshots || 0) / p.disparos) * 100 : null;
                  const estado = p.victoria ? "gana" : p.empate ? "empate" : "pierde";
                  return (
                    <li key={p.id || i} className={"hp-fila " + estado} data-testid="historial-partida">
                      {mp?.splash && <img className="hp-fila-fondo" src={mp.splash} alt="" loading="lazy" />}
                      <div className="hp-res">
                        <b>{p.victoria ? "Victoria" : p.empate ? "Empate" : "Derrota"}</b>
                        <span className="num">{p.marcador ? p.marcador.replace("-", " : ") : ""}</span>
                        <small>{p.mapa || "—"}</small>
                      </div>
                      <div className="hp-cola">
                        <small>{NOMBRE_COLA[p.cola || ""] || (p.cola ? p.cola : "Personalizada")}</small>
                        {tier && <img src={tier} alt="" title="Rango en la partida" />}
                      </div>
                      {ag?.busto ? <span className="hp-busto" role="img" aria-label={ag.nombre} style={{ backgroundImage: `url(${ag.busto})` }} /> : ag?.icono ? <img className="hp-busto hp-busto-ico" src={ag.icono} alt={ag.nombre} loading="lazy" /> : <span className="hp-busto" />}
                      <div className="hp-dato"><small>K / D / A</small><b className="num">{p.kills} / <span className={p.muertes > p.kills ? "pierde" : ""}>{p.muertes}</span> / {p.asistencias}</b></div>
                      <div className="hp-dato"><small>ACS</small><b className="num">{num(p.acs)}</b></div>
                      <div className="hp-dato hp-dato-hs"><small>HS %</small><b className="num">{num(hs, 1, "%")}</b></div>
                      <div className="hp-dato hp-dato-chico"><small>Daño / ronda</small><b className="num">{p.rondas ? num((p.dano || 0) / p.rondas) : "—"}</b></div>
                      <div className="hp-cuando">{hace(p.fecha) || "—"}</div>
                    </li>
                  );
                })}
              </ul>
            )}
        </section>
      </div>
    </div>
  );
}
