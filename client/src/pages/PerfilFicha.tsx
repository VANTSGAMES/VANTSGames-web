import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { rangoDeXp } from "@/lib/rangos";
import { BanderaPais } from "@/components/BanderaPais";
import { agrupar, iconoRango } from "@/launcher/PanelValorant";
import { cargarCatalogo, clave, type Catalogo } from "@/launcher/valorantCatalogo";
import type { ProgresoValorant } from "@/launcher/vantsApi";
import { useMisEquipos, useMisInscripciones } from "./Vants";
import { useMisInsignias } from "./Membresias";
import "./perfil-ficha.css";

/**
 * Perfil nuevo (diseño «Tournament Hub»): ficha del jugador con marco, partidas recientes,
 * agentes principales, trofeos e hitos, torneos, equipo y gráfico de combate.
 * Solo datos reales: donde aún no hay, «—».
 */

const ICO = (n: string) => `/iconos-vp/${n}.webp`;
const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : null);
const num = (v: number | null | undefined, dec = 0, suf = "") =>
  v == null || Number.isNaN(v) ? "—" : v.toLocaleString("es-VE", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
const ROL_ES: Record<string, string> = { duelist: "Duelista", initiator: "Iniciador", controller: "Controlador", sentinel: "Centinela" };
const AGENTES_GUIA = ["Jett", "Omen", "Reyna"];

export interface FichaProps {
  foto: ReactNode;
  nombre: string | null;
  pais: string;
  paisNombre: string | null;
  esFundador: boolean;
  xp: number | null;
  acciones: ReactNode;
}

function Mascara({ n, className = "" }: { n: string; className?: string }) {
  return <span className={"pn-mask " + className} style={{ ["--ico" as string]: `url(${ICO(n)})` }} aria-hidden />;
}

function Cuenta({ hasta }: { hasta: number }) {
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.floor((hasta - ahora) / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  const dos = (n: number) => String(n).padStart(2, "0");
  return <b className="pn-cuenta num">{d > 0 ? `${d}d ${dos(h)}:${dos(m)}` : `${dos(h)}:${dos(m)}:${dos(x)}`}</b>;
}

/** Gráfico de cinco ejes con los números reales del jugador (cada eje, sobre un tope razonable). */
function Radar({ ejes }: { ejes: { k: string; v: number | null; tope: number; txt: string }[] }) {
  const C = 110, R = 78;
  const punto = (i: number, f: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / ejes.length;
    return [C + Math.cos(a) * R * f, C + Math.sin(a) * R * f];
  };
  const anillo = (f: number) => ejes.map((_, i) => punto(i, f).join(",")).join(" ");
  const hay = ejes.some((e) => e.v != null);
  const forma = ejes.map((e, i) => punto(i, e.v == null ? 0 : Math.max(0.06, Math.min(1, e.v / e.tope))).join(",")).join(" ");
  return (
    <svg viewBox="0 0 220 220" className="pn-radar" role="img" aria-label={"Perfil de combate: " + ejes.map((e) => `${e.k} ${e.txt}`).join(", ")}>
      {[1, 0.75, 0.5, 0.25].map((f) => <polygon key={f} points={anillo(f)} className="pn-radar-anillo" />)}
      {ejes.map((_, i) => { const [x, y] = punto(i, 1); return <line key={i} x1={C} y1={C} x2={x} y2={y} className="pn-radar-eje" />; })}
      {hay && <polygon points={forma} className="pn-radar-forma" />}
      {ejes.map((e, i) => {
        const [x, y] = punto(i, 1.28);
        return (
          <text key={e.k} x={x} y={y} textAnchor={Math.abs(x - C) < 8 ? "middle" : x > C ? "start" : "end"} dominantBaseline="middle" className="pn-radar-txt">
            <tspan x={x}>{e.k}</tspan>
            <tspan x={x} dy="12" className="pn-radar-val">{e.txt}</tspan>
          </text>
        );
      })}
    </svg>
  );
}

export function FichaPerfil({ foto, nombre, pais, paisNombre, esFundador, xp, acciones }: FichaProps) {
  const prog = useApi<{ valorant?: ProgresoValorant }>("/int/progreso", { auth: true });
  const equipos = useMisEquipos();
  const inscr = useMisInscripciones();
  const ins = useMisInsignias();
  const [cat, setCat] = useState<Catalogo>({ agentes: [], armas: [], mapas: [] });
  useEffect(() => { void cargarCatalogo().then(setCat); }, []);

  const v = prog.data?.valorant ?? null;
  const partidas = v?.partidas || [];
  const porAgente = useMemo(() => agrupar(partidas, "agente"), [partidas]);
  const agente = (n: string | null) => (n ? cat.agentes.find((a) => clave(a.nombre) === clave(n)) : undefined);
  const mapa = (n: string | null) => (n ? cat.mapas.find((m) => clave(m.nombre) === clave(n)) : undefined);

  // Mismos cálculos que el panel de VALORANT del Inicio.
  const s = v?.stats || {};
  const ult = partidas.reduce((t, p) => ({ k: t.k + p.kills, d: t.d + p.muertes, a: t.a + p.asistencias, w: t.w + (p.victoria ? 1 : 0) }), { k: 0, d: 0, a: 0, w: 0 });
  const conTotales = v?.fuente === "riot" && s.kills != null && s.muertes != null;
  const winRate = conTotales && s.winrate != null ? s.winrate : v?.competitivas && v.victorias != null ? pct(v.victorias, v.competitivas) : pct(ult.w, partidas.length);
  const kd = s.kd ?? (ult.d ? ult.k / ult.d : null);
  const hs = s.hs ?? null;
  const acsL = partidas.map((p) => p.acs).filter((x): x is number => x != null);
  const acs = acsL.length ? acsL.reduce((a, b) => a + b, 0) / acsL.length : null;
  const asis = partidas.length ? ult.a / partidas.length : null;
  const killsP = partidas.length ? ult.k / partidas.length : null;

  const riotTag = v?.riot?.includes("#") ? v.riot.split("#").pop() : null;
  const principal = porAgente[0] ? agente(porAgente[0].nombre) : undefined;
  const rolTxt = principal ? (ROL_ES[clave(principal.rol)] || principal.rol) + " · " + principal.nombre : null;
  const icoRango = v?.icono || iconoRango(v?.tier);
  const equipo = equipos.data?.equipos?.[0] ?? null;
  const proximo = (inscr.data?.inscripciones || [])
    .filter((i) => i.starts_at && new Date(i.starts_at).getTime() > Date.now())
    .sort((a, b) => new Date(a.starts_at!).getTime() - new Date(b.starts_at!).getTime())[0] ?? null;
  const nInscr = inscr.data?.inscripciones?.length ?? null;
  const nIns = ins.data?.conseguidas?.length ?? null;
  const rango = xp != null ? rangoDeXp(xp) : null;
  const conectado = !!v?.activo;

  const hitos = [
    { img: "b-corona", t: "Rango VANTS", s: rango ? `${rango.actual.nombre} · ${num(xp)} XP` : "—", to: "/perfil/logros", tono: "oro" },
    { img: "b-trofeo", t: "Torneos", s: nInscr == null ? "—" : nInscr === 1 ? "1 inscripción" : `${nInscr} inscripciones`, to: "/torneos", tono: "oro" },
    { img: "b-estrella", t: "Insignias", s: nIns == null ? "—" : `${nIns} conseguidas`, to: "/perfil/logros", tono: "oro" },
    { img: "b-mira", t: "Logros VALORANT", s: v?.logros ? `${v.logros.conseguidos} / ${v.logros.total}` : "—", to: "/track", tono: "turquesa" },
  ];

  return (
    <div className="pn" data-testid="perfil-ficha">
      {/* Ficha del jugador */}
      <aside className="pn-ficha pn-caja">
        <span className="pn-ficha-luz" aria-hidden />
        <div className="pn-marco">{foto}</div>
        <h1 className="pn-nombre" data-testid="perfil-nombre-bandera">{nombre || "Sin nombre público"}</h1>
        <div className="pn-tag">{riotTag ? "#" + riotTag : v?.riot || (nombre ? "Riot ID sin conectar" : <Link href="/perfil/ajustes">Elegir nombre →</Link>)}</div>
        {equipo ? (
          <Link href="/equipos" className="pn-equipo" data-testid="perfil-equipo">
            <img src={equipo.logo_url || ICO("b-escudo")} alt="" />
            <span>{equipo.nombre}{equipo.tag ? ` [${equipo.tag}]` : ""}</span>
          </Link>
        ) : (
          <Link href="/comunidad/lfg" className="pn-equipo pn-equipo-vacio" data-testid="perfil-equipo">
            <img src={ICO("b-escudo")} alt="" />
            <span>Buscar equipo</span>
          </Link>
        )}
        {esFundador && <span className="pn-fundador">Fundador de VANTS</span>}
        <ul className="pn-lineas">
          <li>
            {principal?.rolIcono ? <img src={principal.rolIcono} alt="" /> : <Mascara n="m-jugar" />}
            <span>{rolTxt || "Rol sin datos todavía"}</span>
          </li>
          <li>
            {icoRango ? <img src={icoRango} alt="" /> : <Mascara n="m-stats" />}
            <span>{v?.tier ? v.tier + (v.rr != null ? ` · ${v.rr} RR` : "") : "Sin clasificar"}</span>
          </li>
          <li>
            <BanderaPais code={pais} size={18} />
            <span data-testid="perfil-pais-nombre">{(paisNombre || "País sin definir") + (v?.region ? " · " + v.region.toUpperCase() : "")}</span>
          </li>
        </ul>
        <div className="pn-stats">
          <div><small>K/D</small><b className="num">{num(kd, 2)}</b></div>
          <div><small>% Victorias</small><b className="num">{num(winRate, 1, "%")}</b></div>
          <div><small>Headshot</small><b className="num">{num(hs, 1, "%")}</b></div>
          <div><small>ACS</small><b className="num">{num(acs)}</b></div>
        </div>
        {conectado
          ? <div className="pn-estado"><span className="pn-punto" aria-hidden />Cuenta de Riot conectada</div>
          : <Link href="/perfil/cuentas" className="pn-estado pn-estado-off">Conecta tu cuenta de Riot →</Link>}
        <div className="pn-acciones">{acciones}</div>
      </aside>

      {/* Centro: partidas, agentes y trofeos */}
      <section className="pn-centro pn-caja">
        <h2 className="pn-titulo">Resumen del jugador <span>//</span> VALORANT</h2>

        <h3 className="pn-sub pn-sub-link">Partidas recientes <Link href="/perfil/partidas">Ver historial →</Link></h3>
        {partidas.length ? (
          <div className="pn-partidas">
            {partidas.slice(0, 3).map((p, i) => {
              const ag = agente(p.agente), mp = mapa(p.mapa);
              return (
                <div key={i} className={"pn-partida " + (p.victoria ? "gana" : "pierde")} data-testid="perfil-partida">
                  <div className="pn-res"><b>{p.victoria ? "Victoria" : "Derrota"}</b> <span className="num">{p.marcador || ""}</span><small>{p.agente || "—"}</small></div>
                  <div className="pn-mapa"><small>Mapa</small><b>{p.mapa || "—"}</b></div>
                  {mp?.splash ? <img className="pn-mapa-img" src={mp.splash} alt="" loading="lazy" /> : <span className="pn-mapa-img" />}
                  <div className="pn-dato"><small>K / D / A</small><b className="num">{p.kills} / {p.muertes} / {p.asistencias}</b></div>
                  <div className="pn-dato"><small>ACS</small><b className="num">{num(p.acs)}</b></div>
                  {ag?.icono ? <img className="pn-agente-ico" src={ag.icono} alt={ag.nombre} /> : <span className="pn-agente-ico" />}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="pn-vacio">{prog.isLoading ? "Cargando tus partidas…" : <>Aún no hay partidas importadas. <Link href="/perfil/cuentas">Conecta tu cuenta de Riot</Link> para verlas aquí.</>}</p>
        )}

        <h3 className="pn-sub">Agentes principales</h3>
        <div className="pn-agentes">
          {(porAgente.length ? porAgente.slice(0, 3).map((a) => ({ n: a.nombre, wr: pct(a.victorias, a.partidas), np: a.partidas })) : AGENTES_GUIA.map((n) => ({ n, wr: null, np: null }))).map((a) => {
            const ag = agente(a.n);
            return (
              <div key={a.n} className={"pn-agente" + (a.np == null ? " guia" : "")} data-testid="perfil-agente">
                {ag?.icono ? <img src={ag.icono} alt="" /> : <span className="pn-agente-hueco" />}
                <div>
                  <small>{a.n}</small>
                  <b className="num">{num(a.wr, 0, "%")}</b>
                  <small>{a.np == null ? "% victorias" : `% victorias · ${a.np} ${a.np === 1 ? "partida" : "partidas"}`}</small>
                </div>
              </div>
            );
          })}
        </div>

        <h3 className="pn-sub">Trofeos e hitos</h3>
        <div className="pn-hitos">
          {hitos.map((h) => (
            <Link key={h.t} href={h.to} className={"pn-hito " + h.tono} data-testid="perfil-hito">
              <img src={ICO(h.img)} alt="" />
              <div><b>{h.t}</b><small>{h.s}</small></div>
            </Link>
          ))}
        </div>
      </section>

      {/* Lado: torneo, equipo y combate */}
      <aside className="pn-lado pn-caja">
        <h2 className="pn-titulo pn-titulo-chico">Próximo torneo</h2>
        <div className="pn-torneo">
          <div className="pn-torneo-cab">{proximo?.torneo || "VANTS · Torneos"}</div>
          <div className="pn-bracket" aria-hidden><span /><span /><i /><span className="final" /></div>
          {proximo ? (
            <div className="pn-torneo-pie">
              <div><small>Tu equipo</small><b>{proximo.name}{proximo.tag ? ` [${proximo.tag}]` : ""}</b><small>{new Date(proximo.starts_at!).toLocaleString("es-VE", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</small></div>
              <Cuenta hasta={new Date(proximo.starts_at!).getTime()} />
            </div>
          ) : (
            <div className="pn-torneo-pie"><div><small>Sin torneos próximos</small><Link href="/torneos">Ver torneos abiertos →</Link></div></div>
          )}
        </div>

        <h3 className="pn-sub">{equipo ? "Mi equipo" : "Equipo"}</h3>
        {equipo?.miembros?.length ? (
          <ul className="pn-plantilla">
            {equipo.miembros.slice(0, 6).map((m) => (
              <li key={m.id || m.nick}>
                <Mascara n="m-equipo" />
                <span>{m.nick}</span>
                {/capit|owner|lider/i.test(m.rol) && <img className="pn-corona" src={ICO("b-corona")} alt="Capitán" title="Capitán" />}
                <small>{m.rol}</small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="pn-vacio">Todavía no estás en un equipo. <Link href="/equipos">Crear o unirte a uno →</Link></p>
        )}

        <h3 className="pn-sub">Perfil de combate</h3>
        <Radar ejes={[
          { k: "K/D", v: kd, tope: 2, txt: num(kd, 2) },
          { k: "Kills", v: killsP, tope: 25, txt: num(killsP, 1) },
          { k: "Headshot", v: hs, tope: 40, txt: num(hs, 0, "%") },
          { k: "ACS", v: acs, tope: 320, txt: num(acs) },
          { k: "Asistencias", v: asis, tope: 10, txt: num(asis, 1) },
        ]} />
      </aside>
    </div>
  );
}
