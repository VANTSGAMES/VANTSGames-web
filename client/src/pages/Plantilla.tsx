import { useEffect, useState } from "react";
import { Ico } from "@/components/Ico";
import { Link, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/lib/useApi";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { gameLabel } from "@/lib/format";
import { AvatarImg } from "@/components/ui-vants";
import { useFeedback } from "@/components/FeedbackProvider";
import { NivelFaceit } from "./PerfilFaceit";
import { useMisEquipos, FotoEquipo, mensajeError, type MiEquipo as Equipo } from "./Vants";
import "./plantilla.css";

/**
 * /mi-equipo/plantilla con el diseño «Team & Roster Management»: plantilla con
 * acciones del capitán, qué puede hacer cada rol, invitaciones por código y
 * datos del equipo. Todo con las acciones reales de la API de equipos.
 */

type MiembroVants = { nick: string; rol: string; nivel: number | null; elo: number | null; slug: string | null; pid?: string | null; avatar?: string | null };

const MAX = 10;
const SECCIONES = [
  { to: "/mi-equipo", t: "Mi equipo" },
  { to: "/mi-equipo/plantilla", t: "Gestión de plantilla" },
  { to: "/equipos", t: "Equipos" },
  { to: "/torneos", t: "Torneos" },
  { to: "/mi-calendario", t: "Mis eventos" },
];
/** Lo que permite hoy la API de equipos a cada rol. */
const PERMISOS: { t: string; capitan: boolean; miembro: boolean; nota?: string }[] = [
  { t: "Invitar jugadores (código)", capitan: true, miembro: false },
  { t: "Inscribir en torneos", capitan: true, miembro: true, nota: "Desde la ficha del torneo" },
  { t: "Editar la foto del equipo", capitan: true, miembro: false },
  { t: "Generar un código nuevo", capitan: true, miembro: false },
  { t: "Retirar miembros", capitan: true, miembro: false },
  { t: "Salir del equipo", capitan: true, miembro: true, nota: "Si sale el capitán, la capitanía pasa al siguiente" },
];
const norm = (s?: string | null) => (s || "").trim().toLowerCase();
const desde = (iso: string) => new Date(iso.includes("T") ? iso : iso.replace(" ", "T") + "Z").toLocaleDateString("es-VE", { day: "numeric", month: "short", year: "numeric" }).replace(".", "");

function Gestion({ e }: { e: Equipo }) {
  const qc = useQueryClient();
  const [, navegar] = useLocation();
  const { confirm } = useFeedback();
  const vq = useApi<{ vants: boolean; miembros: MiembroVants[] }>("/int/equipos/" + e.slug);
  const [buscar, setBuscar] = useState("");
  const [rol, setRol] = useState<"capitan" | "miembro">(e.capitan ? "capitan" : "miembro");
  const [codigo, setCodigo] = useState(e.codigo);
  const [st, setSt] = useState<{ k: "ok" | "error"; m: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setCodigo(e.codigo), [e.codigo]);

  const extra = new Map<string, MiembroVants>();
  for (const m of vq.data?.miembros || []) extra.set(norm(m.nick), m);
  const refrescar = () => { qc.invalidateQueries({ queryKey: ["/int/mis-equipos"] }); qc.invalidateQueries({ queryKey: ["/int/equipos/" + e.slug] }); qc.invalidateQueries({ queryKey: ["/api/teams"] }); };
  const accion = async (ruta: string, body: Record<string, unknown>, conf: { titulo: string; texto: string; boton: string } | null, ok: string, despues?: () => void) => {
    if (conf && !(await confirm({ title: conf.titulo, description: conf.texto, confirmLabel: conf.boton, danger: true }))) return;
    setBusy(true);
    try { const r = await api<{ codigo?: string }>(ruta, { method: "POST", auth: true, body }); if (r?.codigo) setCodigo(r.codigo); setSt({ k: "ok", m: ok }); refrescar(); despues?.(); }
    catch (err) { setSt({ k: "error", m: mensajeError(err) }); }
    finally { setBusy(false); }
  };
  const copiar = async () => {
    try { await navigator.clipboard.writeText(codigo || ""); setSt({ k: "ok", m: "Código copiado. Pásaselo a tu compañero para que se una desde «Mi equipo»." }); }
    catch { setSt({ k: "error", m: "No se pudo copiar. Selecciona el código y cópialo a mano." }); }
  };

  const miembros = e.miembros.filter((m) => !buscar.trim() || norm(m.nick).includes(norm(buscar)));
  const libres = MAX - e.miembros.length;
  const solo = e.miembros.length === 1;

  return (
    <>
      <div className="pl-cab">
        <h1 className="pl-h1"><Ico n="t-plantilla" className="vi-titulo" />Gestión de plantilla</h1>
        <span className="pl-chip">Estado del equipo · <em>Activo</em> · {e.nombre}{e.tag ? ` [${e.tag}]` : ""}</span>
      </div>
      {st && <p className={"pl-aviso " + st.k} role="status" data-testid="aviso-plantilla">{st.m}</p>}

      <div className="pl-grid">
        <section className="pl-caja pl-plantilla">
          <h2 className="pl-h2">Plantilla <span>({e.miembros.length}/{MAX})</span></h2>
          <ul>
            {miembros.map((m) => {
              const x = extra.get(norm(m.nick));
              const cap = m.rol === "capitan";
              return (
                <li key={m.nick + m.unido} className={"pl-jugador" + (cap ? " cap" : "") + (m.yo ? " yo" : "")} data-testid="jugador-plantilla">
                  <AvatarImg src={x?.avatar} name={m.nick} size={52} shape="round" />
                  <div className="pl-j-info">
                    {x?.pid ? <Link href={"/u/" + x.pid} className="pl-nick">{m.nick}</Link> : <b className="pl-nick">{m.nick}</b>}
                    {m.yo && <small className="pl-tu">Tú</small>}
                    <span className={"pl-rol" + (cap ? " cap" : "")}>{cap ? <><Ico n="corona" />Capitán</> : "Miembro"}</span>
                  </div>
                  <div className="pl-j-der">
                    {x?.nivel ? <span className="pl-nivel"><NivelFaceit n={x.nivel} size={22} />{x.elo ? <small>{x.elo} ELO</small> : null}</span> : <small className="pl-desde">Sin FACEIT</small>}
                    <small className="pl-desde">Desde {desde(m.unido)}</small>
                  </div>
                  {e.capitan && !m.yo && m.id && (
                    <button type="button" className="pl-btn-sec" disabled={busy} data-testid="retirar-jugador"
                      onClick={() => accion("/int/equipos/expulsar", { slug: e.slug, id: m.id }, { titulo: "Retirar de la plantilla", texto: `${m.nick} dejará de ser miembro de ${e.nombre}. Recibirá un aviso.`, boton: "Retirar" }, `${m.nick} ya no está en la plantilla.`)}>Retirar</button>
                  )}
                </li>
              );
            })}
            {!miembros.length && <li className="pl-vacio">Ningún jugador coincide con «{buscar}».</li>}
          </ul>
          <div className="pl-pie">
            {e.capitan && codigo ? <button type="button" className="pl-cta" onClick={copiar} data-testid="invitar-jugador"><Ico n="mas" className="vi-btn" />Invitar jugador</button> : <span className="pl-cta off">{e.capitan ? "Sin código" : "Solo el capitán invita"}</span>}
            <label className="pl-buscar"><span className="sr-only">Buscar en la plantilla</span><input type="search" placeholder="Buscar jugador…" value={buscar} onChange={(ev) => setBuscar(ev.target.value)} /></label>
          </div>
        </section>

        <section className="pl-caja pl-permisos">
          <h2 className="pl-h2">Roles y permisos</h2>
          <label className="pl-select"><span className="sr-only">Rol</span>
            <select value={rol} onChange={(ev) => setRol(ev.target.value as "capitan" | "miembro")} data-testid="rol-permisos">
              <option value="capitan">Capitán</option>
              <option value="miembro">Miembro</option>
            </select>
          </label>
          <ul>
            {PERMISOS.map((p) => {
              const si = rol === "capitan" ? p.capitan : p.miembro;
              return (
                <li key={p.t} data-testid="permiso">
                  <div><b>{p.t}</b>{p.nota && <small>{p.nota}</small>}</div>
                  <span className={"pl-switch" + (si ? " on" : "")} role="img" aria-label={si ? "Permitido" : "No permitido"}><i /></span>
                </li>
              );
            })}
          </ul>
          <p className="pl-nota">Los permisos son fijos por rol: el capitán es quien crea el equipo y, si sale, pasa al miembro más antiguo.</p>
        </section>

        <div className="pl-der">
          <section className="pl-caja pl-invita">
            <h2 className="pl-h2">Invitaciones <span>({libres} {libres === 1 ? "plaza libre" : "plazas libres"})</span></h2>
            {e.capitan && codigo ? (
              <>
                <p className="pl-texto">Tus compañeros se unen con este código desde «Mi equipo». Si se filtra, genera uno nuevo y el anterior dejará de funcionar.</p>
                <div className="pl-codigo"><b className="num" data-testid="codigo-plantilla">{codigo}</b>
                  <button type="button" className="pl-ok" onClick={copiar}>Copiar</button>
                  <button type="button" className="pl-no" disabled={busy} onClick={() => accion("/int/equipos/codigo", { slug: e.slug }, { titulo: "Generar código nuevo", texto: "El código actual dejará de funcionar. Quien aún no se haya unido necesitará el nuevo.", boton: "Generar" }, "Código nuevo generado.")}>Nuevo</button>
                </div>
              </>
            ) : <p className="pl-texto">Solo el capitán ve el código de invitación. Pídeselo si quieres traer a alguien al equipo.</p>}
            {libres <= 0 && <p className="pl-texto pl-lleno">La plantilla está completa: nadie más puede unirse hasta que haya una plaza libre.</p>}
          </section>

          <section className="pl-caja pl-perfil">
            <h2 className="pl-h2">Datos del equipo</h2>
            <div className="pl-perfil-fila">
              <FotoEquipo e={e} size={64} onCambio={(m) => { setSt(m); refrescar(); }} />
              <div>
                <small>Nombre del equipo</small>
                <b>{e.nombre}{e.tag && <span className="pl-tag">{e.tag}</span>}</b>
                <span>{gameLabel(e.juego)}{e.region ? ` · ${e.region}` : ""}</span>
              </div>
            </div>
            <div className="pl-perfil-acc">
              <Link href={"/equipos/" + e.slug} className="pl-btn-sec">Ficha pública</Link>
              <button type="button" className="pl-peligro" disabled={busy} data-testid="salir-equipo"
                onClick={() => accion("/int/equipos/salir", { slug: e.slug },
                  solo ? { titulo: "Disolver equipo", texto: `Eres el único miembro: ${e.nombre} se disolverá.`, boton: "Disolver" }
                    : { titulo: "Salir del equipo", texto: `Dejarás ${e.nombre}.` + (e.capitan ? " La capitanía pasará al miembro más antiguo." : ""), boton: "Salir" },
                  solo ? "Equipo disuelto." : "Has salido del equipo.", () => navegar("/mi-equipo"))}>{solo ? "Disolver equipo" : "Salir del equipo"}</button>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

export default function Plantilla() {
  const { status, login } = useAuth();
  const q = useMisEquipos();
  const equipos = q.data?.equipos || [];
  const [sel, setSel] = useState<string | null>(null);
  const e = equipos.find((x) => x.slug === sel) || equipos[0] || null;

  return (
    <section className="pl wrap" data-testid="plantilla">
      <div className="pl-arriba">
        <nav className="pl-secciones" aria-label="Secciones de equipo">
          {SECCIONES.map((s) => <Link key={s.to} href={s.to} className={"pl-sec" + (s.to === "/mi-equipo/plantilla" ? " on" : "")} aria-current={s.to === "/mi-equipo/plantilla" ? "page" : undefined}>{s.t}</Link>)}
        </nav>
        {equipos.length > 1 && (
          <div className="pl-selector" role="tablist" aria-label="Tus equipos">
            {equipos.map((x) => <button key={x.slug} type="button" role="tab" aria-selected={x.slug === e?.slug} className={"pl-sel" + (x.slug === e?.slug ? " on" : "")} onClick={() => setSel(x.slug)}>{x.tag || x.nombre}</button>)}
          </div>
        )}
      </div>
      {status === "anonimo" ? (
        <div className="pl-caja pl-intro">
          <h1 className="pl-h1"><Ico n="t-plantilla" className="vi-titulo" />Gestión de plantilla</h1>
          <p className="pl-texto">Inicia sesión para gestionar la plantilla de tu equipo.</p>
          <button type="button" className="pl-cta" onClick={() => login({ returnTo: "/mi-equipo/plantilla" })}>Iniciar sesión</button>
        </div>
      ) : q.isLoading || status !== "autenticado" ? <p className="pl-texto">Cargando…</p> : e ? <Gestion key={e.slug} e={e} /> : (
        <div className="pl-caja pl-intro">
          <h1 className="pl-h1"><Ico n="t-plantilla" className="vi-titulo" />Gestión de plantilla</h1>
          <p className="pl-texto">Todavía no perteneces a ningún equipo. Crea el tuyo o únete con un código desde «Mi equipo».</p>
          <Link href="/mi-equipo" className="pl-cta">Ir a Mi equipo</Link>
        </div>
      )}
    </section>
  );
}
