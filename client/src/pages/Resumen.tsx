import { useEffect, useState } from "react";
import { Ico } from "@/components/Ico";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { useAuth } from "@/lib/auth";
import { rangoDeXp } from "@/lib/rangos";
import { iconoRango } from "@/launcher/PanelValorant";
import { cargarCatalogo, clave, type Catalogo } from "@/launcher/valorantCatalogo";
import type { ProgresoValorant } from "@/launcher/vantsApi";
import "./resumen.css";

/**
 * /resumen con el diseño «Overview»: datos del jugador (rango VANTS, VALORANT),
 * modos de juego de la web y actividad reciente. Solo datos reales.
 */

interface Partida {
  fecha?: string | null; cola?: string; mapa: string | null; agente: string | null; victoria: boolean; empate?: boolean;
  marcador: string | null; kills: number; muertes: number; asistencias: number; acs: number | null;
}
const SECCIONES = [
  { to: "/resumen", t: "Resumen" },
  { to: "/perfil", t: "Perfil" },
  { to: "/perfil/partidas", t: "Partidas" },
  { to: "/comunidad/misiones", t: "Misiones" },
  { to: "/clasificacion", t: "Clasificación" },
];
const NOMBRE_COLA: Record<string, string> = {
  competitive: "Competitivo", unrated: "Sin clasificar", deathmatch: "Deathmatch", hurm: "Duelo por equipos",
  spikerush: "Spike Rush", ggteam: "Escalada", swiftplay: "Swiftplay", premier: "Premier",
};
const MODOS = [
  { to: "/rankeds", img: "m-competitivo", t: "Rankeds VANTS", s: "Partidas clasificatorias 5v5", vivo: true },
  { to: "/torneos", img: "copa-plata", t: "Torneos", s: "Circuito oficial" },
  { to: "/comunidad/misiones", img: "medalla", t: "Misiones", s: "Retos semanales con XP" },
  { to: "/copas", img: "espadas-rojas2", t: "Copas comunitarias", s: "Torneos de la comunidad" },
];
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
  return rtf.format(Math.round(s / 86400), "day");
}

/** Línea del ACS de las últimas partidas (de la más antigua a la más reciente). */
function Linea({ serie }: { serie: number[] }) {
  if (serie.length < 2) return <p className="rs-sin-linea">La gráfica de rendimiento aparece con dos partidas o más.</p>;
  const w = 260, h = 90, max = Math.max(...serie), min = Math.min(...serie), r = max - min || 1;
  const pts = serie.map((v, i) => `${(i / (serie.length - 1)) * w},${h - 6 - ((v - min) / r) * (h - 12)}`).join(" ");
  return (
    <figure className="rs-linea">
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label={"ACS de las últimas " + serie.length + " partidas: " + serie.join(", ")}>
        <defs><linearGradient id="rs-l" x1="0" x2="1"><stop offset="0" stopColor="#2ee6d6" /><stop offset="1" stopColor="#a66bff" /></linearGradient></defs>
        <polyline points={pts} fill="none" stroke="url(#rs-l)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <figcaption>ACS · últimas {serie.length} partidas</figcaption>
    </figure>
  );
}

export default function Resumen() {
  const { status, login } = useAuth();
  const auth = status === "autenticado";
  const prog = useApi<{ valorant?: ProgresoValorant; vants?: { xp: number } }>("/int/progreso", { auth: true, enabled: auth });
  const hist = useApi<{ valorant?: { partidas?: Partida[] } }>("/int/valorant", { auth: true, enabled: auth });
  const perfil = useApi<{ xp?: number | null }>("/api/account/perfil", { auth: true, enabled: auth });
  const [cat, setCat] = useState<Catalogo>({ agentes: [], armas: [], mapas: [] });
  useEffect(() => { void cargarCatalogo().then(setCat); }, []);

  const v = prog.data?.valorant ?? null;
  const partidas = hist.data?.valorant?.partidas?.length ? hist.data.valorant.partidas : (v?.partidas as Partida[] | undefined) || [];
  const s = v?.stats || {};
  const ult = partidas.reduce((t, p) => ({ k: t.k + p.kills, d: t.d + p.muertes, w: t.w + (p.victoria ? 1 : 0), l: t.l + (!p.victoria && !p.empate ? 1 : 0) }), { k: 0, d: 0, w: 0, l: 0 });
  const conTotales = v?.fuente === "riot" && s.kills != null && s.muertes != null;
  const winRate = conTotales && s.winrate != null ? s.winrate : v?.competitivas && v.victorias != null ? (v.victorias / v.competitivas) * 100 : ult.w + ult.l ? (ult.w / (ult.w + ult.l)) * 100 : null;
  const kd = s.kd ?? (ult.d ? ult.k / ult.d : null);
  const xp = typeof perfil.data?.xp === "number" ? perfil.data.xp : typeof prog.data?.vants?.xp === "number" ? prog.data.vants.xp : null;
  const rango = xp != null ? rangoDeXp(xp) : null;
  const icoRango = v?.icono || iconoRango(v?.tier);
  const serie = partidas.slice(0, 10).map((p) => p.acs).filter((x): x is number => x != null).reverse();
  const agente = (n: string | null) => (n ? cat.agentes.find((a) => clave(a.nombre) === clave(n)) : undefined);
  const arte = (partidas[0]?.agente && agente(partidas[0].agente)?.retrato) || cat.agentes.find((a) => a.nombre === "Omen")?.retrato || null;
  const cargando = auth && (prog.isLoading || hist.isLoading);

  return (
    <section className="rs wrap" data-testid="resumen">
      <nav className="rs-secciones" aria-label="Secciones del jugador">
        {SECCIONES.map((x) => <Link key={x.to} href={x.to} className={"rs-sec" + (x.to === "/resumen" ? " on" : "")} aria-current={x.to === "/resumen" ? "page" : undefined}>{x.t}</Link>)}
      </nav>
      <div className="rs-cab">
        <h1 className="rs-h1"><Ico n="t-resumen" className="vi-titulo" />Resumen</h1>
        <span className="rs-chip">Estadísticas de carrera{v?.riot ? ` · ${v.riot}` : ""}</span>
      </div>

      <div className="rs-grid">
        <div className="rs-izq">
          <section className="rs-caja rs-jugador" data-testid="resumen-jugador">
            {arte && <img className="rs-arte" src={arte} alt="" aria-hidden loading="lazy" />}
            <h2 className="rs-h2">Mi jugador</h2>
            {!auth ? (
              <div className="rs-in">
                <p className="rs-vacio">Inicia sesión para ver tu rango VANTS, tus estadísticas de VALORANT y tu actividad reciente.</p>
                <button type="button" className="rs-cta rs-cta-sm" onClick={() => login({ returnTo: "/resumen" })}>Iniciar sesión</button>
              </div>
            ) : (
              <div className="rs-in">
                <div className="rs-stats">
                  <div className="rs-stat"><small>Rango VANTS</small><b>{rango ? rango.actual.nombre : "—"}</b><span>{num(xp)} XP</span></div>
                  <div className="rs-stat"><small>% Victorias</small><b data-testid="winrate">{num(winRate, 1, "%")}</b></div>
                  <div className="rs-stat rs-rango"><small>Rango competitivo</small>
                    <div>{icoRango && <img src={icoRango} alt="" aria-hidden />}<b data-testid="rango-valo">{v?.tier || (v?.activo ? "Sin clasificar" : "—")}</b></div>
                    {v?.rr != null && <span>{v.rr} RR</span>}
                  </div>
                  <div className="rs-stat"><small>K/D</small><b>{num(kd, 2)}</b></div>
                  <div className="rs-stat"><small>Competitivas</small><b>{num(v?.competitivas ?? null)}</b></div>
                  <div className="rs-stat rs-stat-linea"><Linea serie={serie} /></div>
                </div>
                {!cargando && !v?.activo && <p className="rs-vacio rs-aviso">Conecta tu cuenta de Riot para ver tu rango y estadísticas de VALORANT. <Link href="/riot">Conectar Riot →</Link></p>}
              </div>
            )}
          </section>

          <section className="rs-caja">
            <div className="rs-caja-cab"><h2 className="rs-h2">Modos de juego</h2><small>Compite en VANTS</small></div>
            <div className="rs-modos">
              {MODOS.map((m) => (
                <Link key={m.to} href={m.to} className="rs-modo" data-testid="modo-juego">
                  <Ico n={m.img} />
                  <div><b>{m.t}</b><span>{m.s}</span></div>
                  {m.vivo && <i className="rs-punto" aria-hidden />}
                </Link>
              ))}
              <Link href="/rankeds" className="rs-cta" data-testid="cta-rankeds"><b><Ico n="espadas" className="vi-btn" />Buscar partida</b><span>Rankeds VANTS · 5v5 competitivo</span></Link>
            </div>
          </section>
        </div>

        <aside className="rs-caja rs-feed">
          <div className="rs-caja-cab"><h2 className="rs-h2">Actividad</h2><small>Lo más reciente</small></div>
          {!auth ? <p className="rs-vacio">Tu actividad aparece aquí al iniciar sesión.</p> : cargando ? <p className="rs-vacio">Cargando…</p> : (
            <ul>
              {partidas.slice(0, 3).map((p, i) => {
                const a = agente(p.agente);
                const c = p.victoria ? "v" : p.empate ? "e" : "d";
                return (
                  <li key={i} className={"rs-item " + c} data-testid="actividad-partida">
                    <div className="rs-it-izq">
                      <b className="rs-res">{p.victoria ? "Victoria" : p.empate ? "Empate" : "Derrota"}</b>
                      {p.marcador && <span className="num">{p.marcador.replace("-", " : ")}</span>}
                      <small>{NOMBRE_COLA[p.cola || ""] || "VALORANT"}{p.mapa ? " · " : ""}<em>{p.mapa}</em></small>
                    </div>
                    <div className="rs-it-der">
                      <div className="rs-kda">
                        {a?.icono && <img src={a.icono} alt={a.nombre} title={a.nombre} />}
                        <div><small>K / D / A</small><b className="num">{p.kills} / {p.muertes} / {p.asistencias}</b></div>
                      </div>
                      <div className="rs-it-pie">{p.acs != null && <span className="rs-acs">ACS {Math.round(p.acs)}</span>}<small>{hace(p.fecha) || ""}</small></div>
                    </div>
                  </li>
                );
              })}
              {!partidas.length && <li className="rs-vacio">{v?.activo ? "Aún no hay partidas sincronizadas de VALORANT." : "Conecta Riot para ver aquí tus partidas."}</li>}
              {rango && (
                <li className="rs-item sube" data-testid="actividad-rango">
                  <div className="rs-it-izq">
                    <b className="rs-res">{rango.siguiente ? "Próximo rango" : "Rango máximo"}</b>
                    <small>Rango VANTS · <em>{rango.actual.nombre}</em></small>
                  </div>
                  <div className="rs-it-der">
                    <b className="rs-xp num">{rango.siguiente ? `${num(rango.faltan)} XP` : `${num(xp)} XP`}</b>
                    <small>{rango.siguiente ? `para ${rango.siguiente.nombre}` : "Has llegado a lo más alto"}</small>
                    <div className="rs-barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(rango.progreso * 100)}><i style={{ width: `${Math.round(rango.progreso * 100)}%` }} /></div>
                  </div>
                </li>
              )}
            </ul>
          )}
          {auth && <Link href="/perfil/partidas" className="rs-mas">Ver historial completo →</Link>}
        </aside>
      </div>
    </section>
  );
}
