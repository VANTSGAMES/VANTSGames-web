import { useEffect, useState } from "react";
import { Ico } from "@/components/Ico";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { fechaDb, textoRenovacion, type ResumenCreditos } from "@/lib/creditos";
import { Insignia3D, useCatalogoInsignias, rareza, type EstadoInsignia, type Insignia } from "@/components/Insignia3D";
import { useFeedback } from "@/components/FeedbackProvider";
import { cargarCatalogo } from "@/launcher/valorantCatalogo";
import "./inventario.css";

/**
 * /inventario con el diseño «Inventory & Schedule»: tus insignias, créditos,
 * bono diario, plan y recompensas, todo con datos reales de tu cuenta.
 */

type Recompensas = { ganadas: { motivo: string; texto: string; creditos: number; creado: string }[]; premios: { motivo: string; texto: string; creditos: number }[]; total_reciente: number };
type MisInsignias = { sello: string | null; insignias: EstadoInsignia[]; conseguidas: string[] };

const SECCIONES = [
  { to: "/inventario", t: "Inventario" },
  { to: "/insignias", t: "Insignias" },
  { to: "/perfil/creditos", t: "Créditos" },
  { to: "/perfil/membresia", t: "Mi plan" },
  { to: "/perfil/logros", t: "Logros" },
];
const num = (n: number) => n.toLocaleString("es-VE");
const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
function hace(d: Date | null, ahora: number) {
  if (!d) return "";
  const m = Math.round((ahora - d.getTime()) / 60000);
  if (m < 60) return `hace ${Math.max(1, m)} min`;
  if (m < 1440) return `hace ${Math.round(m / 60)} h`;
  return `hace ${Math.round(m / 1440)} d`;
}
function falta(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}m`;
}

/** Junta las recompensas seguidas del mismo tipo (p. ej. tres clips) en una sola fila. */
function agrupar(g: Recompensas["ganadas"]) {
  const out: { texto: string; creditos: number; creado: string; n: number; motivo: string }[] = [];
  for (const x of g) {
    const u = out[out.length - 1];
    if (u && u.motivo === x.motivo) { u.n += 1; u.creditos += Number(x.creditos) || 0; }
    else out.push({ texto: x.texto, creditos: Number(x.creditos) || 0, creado: x.creado, n: 1, motivo: x.motivo });
  }
  return out;
}

export default function Inventario() {
  const { status, login } = useAuth();
  const dentro = status === "autenticado";
  const { toast } = useFeedback();
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 30_000); return () => clearInterval(t); }, []);
  const [arte, setArte] = useState<string | null>(null);
  useEffect(() => { void cargarCatalogo().then((c) => setArte(c.agentes.find((a) => a.nombre === "Killjoy")?.retrato || null)); }, []);

  const cred = useApi<ResumenCreditos>(dentro ? "/int/creditos" : null, { auth: true });
  const rec = useApi<Recompensas>(dentro ? "/int/recompensas" : null, { auth: true });
  const mias = useApi<MisInsignias>("/int/insignias/mias", { auth: true, enabled: dentro });
  const cat = useCatalogoInsignias();
  const [cobrando, setCobrando] = useState(false);

  const c = cred.data;
  const catalogo = cat.data?.catalogo || [];
  const estado = new Map((mias.data?.insignias || []).map((e) => [e.code, e]));
  const conseguidas = catalogo.filter((b) => estado.get(b.code)?.ok);
  const pct = catalogo.length ? Math.round((conseguidas.length / catalogo.length) * 1000) / 10 : null;
  const sello = catalogo.find((b) => b.code === mias.data?.sello) || conseguidas[0] || null;
  // Bloqueadas con progreso primero (las más cerca de conseguirse), luego el resto.
  const bloqueadas = catalogo.filter((b) => !estado.get(b.code)?.ok && !b.manual)
    .map((b) => ({ b, p: estado.get(b.code)?.progreso }))
    .sort((x, y) => (y.p ? y.p.actual / Math.max(1, y.p.meta) : -1) - (x.p ? x.p.actual / Math.max(1, x.p.meta) : -1));

  // Créditos ganados por día (últimos 7 días) a partir de tus movimientos.
  const hoy = new Date(ahora); hoy.setHours(0, 0, 0, 0);
  const semana = Array.from({ length: 7 }, (_, k) => { const d = new Date(hoy); d.setDate(hoy.getDate() - 6 + k); return d; });
  const porDia = semana.map((d) => (c?.movimientos || []).filter((m) => m.delta > 0 && fechaDb(m.creado)?.toDateString() === d.toDateString()).reduce((a, m) => a + m.delta, 0));
  const maxDia = Math.max(1, ...porDia);
  const ganado7 = porDia.reduce((a, b) => a + b, 0);

  const prox = c ? new Date(c.proximo_bono.en).getTime() : NaN;
  async function cobrar() {
    if (cobrando) return;
    setCobrando(true);
    try {
      const r = await api<{ concedido: boolean; abonado?: number; racha?: number; saldo: number }>("/int/creditos/bono", { method: "POST", auth: true, body: {} });
      toast(r.concedido ? { kind: "ok", title: `+${r.abonado ?? 0} créditos · bono diario`, description: `Racha de ${r.racha ?? 1} ${(r.racha ?? 1) === 1 ? "día" : "días"}. Saldo: ${r.saldo}.` } : { kind: "info", title: "El bono de hoy ya está cobrado", description: "Vuelve mañana para seguir la racha." });
      void cred.refetch();
    } catch {
      toast({ kind: "error", title: "No se pudo cobrar el bono", description: "Inténtalo de nuevo en unos minutos." });
    } finally { setCobrando(false); }
  }

  type Item = { k: string; e: string; c: string; n: string; d: string; r: string; code?: Insignia };
  const items: Item[] = [
    ...(c?.plan.activo || c?.plan.owner ? [{ k: "plan", e: "Activo ahora", c: "vivo", n: "Plan " + c.plan.nombre, d: textoRenovacion(c.plan), r: c.plan.dias_restantes != null ? `${c.plan.dias_restantes} d` : "Sin caducidad" }] : []),
    ...agrupar(rec.data?.ganadas || []).slice(0, 3).map((g, i) => ({ k: "g" + i, e: "Reclamado", c: "ok", n: g.n > 1 ? `${g.texto} ×${g.n}` : g.texto, d: `+${num(g.creditos)} créditos · obtenido`, r: hace(fechaDb(g.creado), ahora) })),
    ...(c && !c.ilimitado ? [{ k: "bono", e: c.bono_hoy ? "Próximo" : "Disponible", c: "prox", n: "Bono diario", d: `+${num(c.proximo_bono.creditos)} créditos${c.racha > 1 ? ` · racha de ${c.racha} días` : ""}`, r: c.bono_hoy && !isNaN(prox) ? "En " + falta(prox - ahora) : "Hoy" }] : []),
    ...bloqueadas.slice(0, 2).map(({ b, p }) => ({ k: b.code, e: "Bloqueada", c: "lock", n: b.nombre, d: `Rareza ${rareza(b.rareza).toLowerCase()} · ${b.requisito}`, r: p ? `${num(p.actual)}/${num(p.meta)}` : "", code: b })),
  ];

  return (
    <section className="iv wrap" data-testid="inventario">
      <nav className="iv-secciones" aria-label="Secciones del inventario">
        {SECCIONES.map((s) => <Link key={s.to} href={s.to} className={"iv-sec" + (s.to === "/inventario" ? " on" : "")} aria-current={s.to === "/inventario" ? "page" : undefined}>{s.t}</Link>)}
      </nav>
      <div className="iv-cab">
        <h1 className="iv-h1"><Ico n="t-inventario" className="vi-titulo" />Inventario y recompensas</h1>
        <span className="iv-chip">{c ? `Plan ${c.plan.nombre} · ${c.ilimitado ? "créditos ilimitados" : `${num(c.saldo)} créditos`}` : "Tu colección VANTS"}</span>
      </div>

      {!dentro ? (
        <div className="iv-caja iv-anon">
          <p className="iv-titulo">Inicia sesión para ver tu inventario</p>
          <p className="iv-vacio">Tus insignias, créditos, bono diario y recompensas de torneos aparecen aquí.</p>
          <button type="button" className="iv-cta iv-cta-sm" onClick={() => login({ returnTo: "/inventario" })}>Iniciar sesión</button>
        </div>
      ) : (
        <div className="iv-grid">
          <div className="iv-izq">
            <article className="iv-caja iv-resumen">
              {arte && <img className="iv-arte" src={arte} alt="" aria-hidden loading="lazy" />}
              <Ico n="cofre" className="iv-cofre" />
              <div className="iv-res-in">
                <h2 className="iv-h2">Resumen del inventario</h2>
                <div className="iv-stats">
                  <div className="iv-stat" data-testid="stat-insignias"><small>Insignias</small><b>{mias.data && catalogo.length ? `${conseguidas.length}/${catalogo.length}` : "—"}</b></div>
                  <div className="iv-stat" data-testid="stat-coleccion"><small>Colección</small><b>{pct != null && mias.data ? `${pct.toLocaleString("es-VE")}%` : "—"}</b></div>
                  <div className="iv-stat" data-testid="stat-racha"><small>Racha de bono</small><b>{c ? `${c.racha} ${c.racha === 1 ? "día" : "días"}` : "—"}</b></div>
                </div>
                <div className="iv-stats iv-stats-2">
                  <div className="iv-stat iv-barras" aria-label={`Créditos ganados en 7 días: ${ganado7}`}>
                    {semana.map((d, k) => <span key={k} style={{ height: `${Math.max(6, (porDia[k] / maxDia) * 100)}%` }} className={porDia[k] ? "con" : ""} title={`${DIAS[d.getDay()]}: +${porDia[k]}`} />)}
                  </div>
                  <div className="iv-stat" data-testid="stat-saldo"><small>Saldo de créditos</small><b>{c ? (c.ilimitado ? "∞" : num(c.saldo)) : "—"}</b>
                    {c && !c.ilimitado && <span className="iv-barra"><i style={{ width: `${Math.min(100, c.porcentaje)}%` }} /></span>}
                    {c && !c.ilimitado && <em>de {num(c.tope)} de tope</em>}
                  </div>
                  <div className="iv-stat iv-dias"><small>Ganado en 7 días</small><b>+{num(ganado7)}</b><div className="iv-dias-n">{semana.map((d, k) => <span key={k}>{DIAS[d.getDay()]}</span>)}</div></div>
                </div>
              </div>
            </article>

            <section className="iv-caja">
              <h2 className="iv-h2">Equipado y temporizadores</h2>
              <div className="iv-equipo">
                <Link href="/perfil/logros" className="iv-eq iv-eq-sello" data-testid="sello-equipado">
                  <small>Sello del perfil</small>
                  {sello ? <><b>{sello.nombre}</b><em className="ok">Equipado</em><span className="iv-eq-img"><Insignia3D d={sello} size={86} titulo={sello.nombre} /></span></> : <><b>Sin sello</b><em>Consigue tu primera insignia</em></>}
                </Link>
                <div className="iv-eq-col">
                  <Link href="/perfil/membresia" className="iv-eq">
                    <Ico n="escudo-cruz" className="iv-eq-ico" /><small>Plan</small><b>{c ? c.plan.nombre : "—"}</b><em className={c?.plan.activo || c?.plan.owner ? "ok" : ""}>{c ? (c.plan.owner ? "Permanente" : c.plan.activo ? (c.plan.recurrente ? "Renovación automática" : c.plan.dias_restantes != null ? `Quedan ${c.plan.dias_restantes} días` : "Activo") : "Gratuito") : "—"}</em>
                  </Link>
                  <Link href="/perfil/creditos" className="iv-eq">
                    <Ico n="credito" className="iv-eq-ico" /><small>Descuento en créditos</small><b>{c ? (c.ilimitado ? "Ilimitados" : `-${c.descuento_creditos}%`) : "—"}</b><em className={c && c.descuento_creditos > 0 ? "ok" : ""}>{c && c.descuento_creditos > 0 ? "Activo" : "Mejora tu plan"}</em>
                  </Link>
                </div>
                <button type="button" className="iv-cta" data-testid="cobrar-bono" disabled={!c || c.bono_hoy || c.ilimitado || cobrando} onClick={cobrar}>
                  <b><Ico n="cofre" className="iv-cta-ico" />{c?.ilimitado ? "Créditos ilimitados" : c?.bono_hoy ? "Bono de hoy cobrado" : "Cobrar bono diario"}</b>
                  <span>{!c ? "Cargando…" : c.ilimitado ? "Tu cuenta no gasta créditos" : c.bono_hoy ? `Próximo bono en ${falta(prox - ahora)} · +${num(c.proximo_bono.creditos)}` : `+${num(c.proximo_bono.creditos)} créditos · 1 listo`}</span>
                </button>
              </div>
            </section>
          </div>

          <aside className="iv-caja iv-lista">
            <div className="iv-caja-cab"><h2 className="iv-h2">Calendario de recompensas</h2><small>Últimas y próximas</small></div>
            {cred.isLoading || rec.isLoading ? <p className="iv-vacio">Cargando…</p> : items.length ? (
              <ul>
                {items.map((it) => (
                  <li key={it.k} className={"iv-item " + it.c} data-testid="recompensa">
                    <div><b className="iv-it-e">{it.e}</b><strong>{it.n}</strong><span>{it.d}</span></div>
                    <div className="iv-it-der">{it.code ? <Insignia3D d={it.code} size={46} conseguida={false} titulo={it.n} /> : null}<small>{it.r}</small></div>
                  </li>
                ))}
              </ul>
            ) : <p className="iv-vacio">Aún no has ganado recompensas. Inscribe a tu equipo en un torneo o publica un clip para empezar.</p>}
            {!!rec.data?.premios?.length && (
              <p className="iv-premios">Ganas créditos con: {rec.data.premios.map((p) => `${p.texto} (+${p.creditos})`).join(" · ")}.</p>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}

