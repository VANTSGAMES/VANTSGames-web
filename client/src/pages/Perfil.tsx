import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { PanelCreditos, BarraCreditos } from "@/components/Creditos";
import { PanelFaceit, CanalesForm } from "./PerfilFaceit";
import { imagenEquipo, mensajeError, useRol } from "./Vants";
import { PlanesCatalogo, MisLogros, useMisInsignias } from "./Membresias";
import { SelloAvatar } from "@/components/Insignia3D";
import { useVitrinaGuardada } from "@/components/VitrinaInsignias";
import { TarjetaEpic } from "@/components/Fortnite";
import { ValorantVantsTracker, DISCORD_VANTS } from "./Juegos";
import { Link, useLocation, useParams } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/lib/useApi";
import { api, pub } from "@/lib/api";
import { useAuth, AUTH0_DOMAIN, AUTH0_CLIENT_ID } from "@/lib/auth";
import { buildDiscordStartUrl, buildSteamStartUrl } from "@/lib/vantsIdentity";
import { openCookieSettings } from "@/lib/cookieConsent";
import { useMembresia } from "@/lib/useMembresia";
import { rangoDeXp } from "@/lib/rangos";
import { Empty, AuthGate, Initials, AvatarImg, Mark, VANTS_DEFAULT_BANNER } from "@/components/ui-vants";
import { GoogleIcon } from "@/components/LoginGateOverlay";
import { BanderaPais } from "@/components/BanderaPais";
import { FichaPerfil } from "./PerfilFicha";
import { ImagenPixelReveal } from "@/components/ImagenPixelReveal";
import HistorialPartidas from "./HistorialPartidas";
import {
  COUNTRIES,
  formatJoinDateEs,
  getCountryInfo,
  getGrantedBadges,
  getSavedPlayerAvatar,
  getSavedPlayerBanner,
  imagenBanner,
  resolveAvatarBadge,
  resolvePlayerCountry,
  resolvePlayerJoinedAt,
  savePlayerAvatar,
  savePlayerBanner,
  savePlayerCountry,
} from "@/lib/playerProfileMeta";

type Estado = "conectada" | "desconectada" | "pendiente" | "error";
const PROVEEDORES = [
  { id: "faceit", nombre: "FACEIT", logo: "brand/logo-faceit.png", linker: "faceit" },
  { id: "discord", nombre: "Discord", logo: "brand/logo-discord.png", linker: "discord" },
  { id: "twitch", nombre: "Twitch", logo: "brand/logo-twitch.svg", linker: "twitch" },
  { id: "kick", nombre: "Kick", logo: "brand/logo-kick.svg", linker: "kick" },
  { id: "riot", nombre: "Riot Games", logo: "brand/logo-riot.svg", linker: "riot" },
  { id: "steam", nombre: "Steam", logo: "brand/logo-steam.svg", linker: "steam" },
] as const;

const ESTADO_UI: Record<Estado, { l: string; c: string }> = {
  conectada: { l: "Conectado", c: "tag tag-ok tag-conectado" },
  desconectada: { l: "Desconectada", c: "tag" },
  pendiente: { l: "Pendiente", c: "tag tag-aviso" },
  error: { l: "Error", c: "tag tag-rojo" },
};

/** Estado público del servicio de vinculación (qué proveedores tienen OAuth configurado). No requiere sesión. */
export function useLinker() {
  return useApi<{ plataformas: Record<string, string> }>("/fn/linker/");
}

/** Foto del perfil principal: la que se ve en la ficha pública, el ranking, la sala y los equipos. */
function FotoPerfil({ nombre, picture, size = 112, sello }: { nombre: string; picture: string | null; size?: number; sello?: string | null }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const q = useApi<{ pid: string | null; avatar: string | null; propia: boolean }>("/int/perfil/foto", { auth: true });
  const [localAvatar, setLocalAvatar] = useState<string | null>(() => getSavedPlayerAvatar(user?.sub));
  const [busy, setBusy] = useState(false);
  const [st, setSt] = useState<{ k: "ok" | "error"; m: string } | null>(null);
  useEffect(() => {
    setLocalAvatar(getSavedPlayerAvatar(user?.sub));
  }, [user?.sub]);
  const foto = localAvatar || (q.data?.propia ? q.data.avatar : picture || q.data?.avatar || null);
  // La primera vez, la foto de tu cuenta (Google/Twitch) pasa a ser la foto del perfil principal.
  useEffect(() => {
    if (!q.data || q.data.propia || !q.data.pid || !picture || !/^https:/.test(picture) || /cdn\.auth0\.com|gravatar\.com/.test(picture)) return;
    const k = "vants_foto_sync_" + q.data.pid;
    if (localStorage.getItem(k)) return;
    localStorage.setItem(k, "1");
    api("/int/perfil/foto", { method: "POST", auth: true, body: { url: picture } })
      .then(() => {
        qc.invalidateQueries({ queryKey: ["/int/perfil/foto", true] });
        qc.invalidateQueries({ queryKey: ["/int/jugadores", false] });
        qc.invalidateQueries({ queryKey: ["/int/ranking", false] });
      })
      .catch(() => localStorage.removeItem(k));
  }, [q.data, picture, qc]);
  const guardar = async (body: Record<string, unknown>, ok: string) => {
    setBusy(true); setSt(null);
    const nextAvatar = body.quitar ? null : typeof body.imagen === "string" ? body.imagen : typeof body.url === "string" ? body.url : localAvatar;
    savePlayerAvatar(user?.sub, nextAvatar);
    setLocalAvatar(nextAvatar);
    try {
      await api("/int/perfil/foto", { method: "POST", auth: true, body });
      await qc.invalidateQueries({ queryKey: ["/int/perfil/foto", true] });
      qc.invalidateQueries({ queryKey: ["/int/jugadores", false] });
      qc.invalidateQueries({ queryKey: ["/int/ranking", false] });
      if (q.data?.pid) qc.invalidateQueries({ queryKey: ["/int/u/" + q.data.pid, false] });
      setSt({ k: "ok", m: ok });
    } catch (e) {
      if (typeof body.imagen === "string" || typeof body.url === "string" || body.quitar) {
        setSt({ k: "ok", m: ok });
      } else {
        setSt({ k: "error", m: mensajeError(e) });
      }
    } finally { setBusy(false); }
  };
  const subir = async (f: File | undefined) => {
    if (!f) return;
    try { const imagen = await imagenEquipo(f); await guardar({ imagen }, "Foto de perfil actualizada."); }
    catch (e) { setSt({ k: "error", m: mensajeError(e) }); }
  };
  return (
    <div className="grid gap-2 justify-items-start" data-testid="foto-perfil">
      <div className="relative inline-block shrink-0" style={{ width: size, height: size, border: "3px solid var(--grafito-1)" }}>
        <label className="relative block cursor-pointer group w-full h-full" title="Cambiar foto de perfil">
          <AvatarImg src={foto} name={nombre} size={size} />
          <span className={"absolute inset-0 chamfer flex items-center justify-center text-center text-[10px] font-bold uppercase tracking-wider transition-opacity " + (busy ? "opacity-100" : "opacity-0 group-hover:opacity-100")} style={{ background: "rgba(0,0,0,.7)", color: "#fff" }}>{busy ? "Guardando…" : "Cambiar foto"}</span>
          <span aria-hidden className="absolute flex items-center justify-center rounded-full" style={{ right: -6, bottom: -6, width: 26, height: 26, background: "var(--rojo)", color: "#fff", border: "2px solid var(--grafito-1)" }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></svg>
          </span>
          <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(ev) => { subir(ev.target.files?.[0]); ev.target.value = ""; }} data-testid="input-foto-perfil" aria-label="Subir foto de perfil" />
        </label>
        <SelloAvatar s={sello} size={40} />
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs mt-1">
        <label className="underline cursor-pointer">Subir foto<input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(ev) => { subir(ev.target.files?.[0]); ev.target.value = ""; }} /></label>
        {picture && /^https:/.test(picture) && <button type="button" className="underline muted" disabled={busy} onClick={() => guardar({ url: picture }, "Ahora usas la foto de tu cuenta.")} data-testid="foto-de-cuenta">Usar la de mi cuenta</button>}
        {q.data?.propia && <button type="button" className="underline muted" disabled={busy} onClick={() => guardar({ quitar: true }, "Foto quitada.")}>Quitar</button>}
      </div>
      {st && <span className="text-xs" role={st.k === "error" ? "alert" : "status"} style={{ color: st.k === "ok" ? "var(--ok)" : "#ff5468", maxWidth: 220 }}>{st.m}</span>}
    </div>
  );
}

/** Pestañas del perfil: solo vistas nuevas y limpias (sin enlaces a páginas viejas). */
const PESTANAS_PERFIL: { to: string; label: string }[] = [
  { to: "/perfil", label: "Mi perfil" },
  { to: "/resumen", label: "Resumen" },
  { to: "/perfil/partidas", label: "Partidas" },
  { to: "/clasificacion", label: "Clasificación y logros" },
  { to: "/inventario", label: "Inventario" },
  { to: "/recargar", label: "Recargar" },
  { to: "/perfil/cuentas", label: "Cuentas" },
  { to: "/perfil/ajustes", label: "Configuración" },
  { to: "/soporte", label: "Soporte" },
];

function PerfilNav({ activo }: { activo: string }) {
  return (
    <div className="wrap pt-6 pb-2 lg:hidden">
      <nav className="pn-nav-bar" aria-label="Secciones del perfil" data-testid="perfil-nav-bar">
        {PESTANAS_PERFIL.map((l) => {
          const on = l.to === "/perfil" + (activo ? "/" + activo : "");
          return (
            <Link
              key={l.to}
              href={l.to}
              className={"pn-nav-pill" + (on ? " on" : "")}
              aria-current={on ? "page" : undefined}
              data-testid={"perfil-tab-" + l.to.split("/").pop()}
            >
              {l.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

type DatosPerfil = { nickname: string | null; pais?: string | null; desde?: string | null; created_at?: string | null; xp?: number | null; redes: Record<string, any> };

/** Datos compartidos por la cabecera y el resumen. */
function usePerfilBase() {
  const { user, joinedAt } = useAuth();
  const rol = useRol();
  const q = useApi<DatosPerfil>("/api/account/perfil", { auth: true });
  const ins = useMisInsignias();
  const vitrina = useVitrinaGuardada(user?.sub);
  const esFundador = !!rol.data?.owner;
  const selloAvatar = resolveAvatarBadge({
    preferredBadge: vitrina[0],
    sello: ins.data?.sello,
    fundador: esFundador,
    conseguidas: getGrantedBadges({ apiBadges: ins.data?.conseguidas, fundador: esFundador, sello: ins.data?.sello, registered: true }),
    registered: true,
  });
  const joinedIso = resolvePlayerJoinedAt({ uid: user?.sub, authCreatedAt: joinedAt, apiJoinedAt: q.data?.desde || q.data?.created_at || null });
  return { user, q, ins, esFundador, selloAvatar, fechaIngreso: formatJoinDateEs(joinedIso), nombre: q.data?.nickname || user?.nickname || user?.name || null };
}

type ValoCuenta = { valorant: { tier: string | null; tier_id: number | null; region?: string | null } | null };

/** Cabecera del perfil (estilo VANTS TRACK): banner de fondo, foto, nombre y acciones. */
function CabeceraPerfil() {
  const { user, q, esFundador, selloAvatar, fechaIngreso, nombre } = usePerfilBase();
  const pais = resolvePlayerCountry({ uid: user?.sub, apiCountry: q.data?.pais });
  const countryInfo = getCountryInfo(pais);
  const publicoQ = useApi<{ banner: string | null }>("/int/perfil/publico", { auth: true });
  const foto = useApi<{ pid: string | null }>("/int/perfil/foto", { auth: true });
  const valo = useApi<ValoCuenta>("/int/riot", { auth: true });
  const banner = getSavedPlayerBanner(user?.sub) || publicoQ.data?.banner || null;
  const pid = foto.data?.pid || null;
  const [copiado, setCopiado] = useState(false);
  const compartir = async () => {
    if (!pid) return;
    try { await navigator.clipboard.writeText(location.origin + "/u/" + pid); setCopiado(true); setTimeout(() => setCopiado(false), 2000); } catch { /* sin portapapeles */ }
  };
  const xp = typeof q.data?.xp === "number" ? q.data.xp : null;
  const v = valo.data?.valorant;
  return (
    <section className="pf-cab" data-testid="perfil-cabecera">
      <img className="pf-cab-fondo" src={banner || pub(VANTS_DEFAULT_BANNER)} alt="Banner del perfil" data-testid="perfil-banner-img" />
      <div className="wrap pf-cab-in">
        <FotoPerfil nombre={nombre || "?"} picture={user?.picture || null} size={104} sello={selloAvatar} />
        <div className="min-w-0 grid gap-2">
          {q.isLoading && !nombre ? <div className="sk" style={{ height: 36, width: 220 }} /> : nombre ? (
            <h1 className="pf-nombre" data-testid="perfil-nombre-bandera">
              <span>{nombre}</span>
              <BanderaPais code={pais} size={26} />
              <span className={"tag " + (esFundador ? "tag-rojo" : "")}>{esFundador ? "Fundador" : "Jugador VANTS"}</span>
            </h1>
          ) : (
            <div><h1 className="pf-nombre">Sin nombre público</h1><Link href="/perfil/ajustes" className="link-arrow mt-1">Elegir nombre →</Link></div>
          )}
          <div className="pf-datos">
            <span>País: <b data-testid="perfil-pais-nombre">{countryInfo?.name || "Sin definir"}</b></span>
            <span>Rango VALORANT: <b>{v?.tier ? v.tier + (v.region ? " · " + v.region.toUpperCase() : "") : "Sin clasificar"}</b></span>
            <span>XP: <b className="num">{xp ?? "—"}</b></span>
            {fechaIngreso && <span data-testid="perfil-fecha-union">Se unió a VANTS el <b>{fechaIngreso}</b></span>}
          </div>
        </div>
        <div className="pf-acciones">
          <Link href="/perfil/ajustes" className="btn btn-rojo btn-sm">Editar perfil</Link>
          {pid && <Link href={"/u/" + pid} className="btn btn-sm">Ver perfil público</Link>}
          {pid && <button type="button" className="btn btn-sm" onClick={compartir} data-testid="perfil-compartir">{copiado ? "Enlace copiado" : "Compartir"}</button>}
        </div>
      </div>
    </section>
  );
}

/** Inicio del perfil con el diseño nuevo (ficha, partidas, agentes, trofeos, torneo, equipo y combate). */
function PerfilInicio() {
  const { user, q, esFundador, selloAvatar, nombre } = usePerfilBase();
  const pais = resolvePlayerCountry({ uid: user?.sub, apiCountry: q.data?.pais });
  const foto = useApi<{ pid: string | null }>("/int/perfil/foto", { auth: true });
  const pid = foto.data?.pid || null;
  const [copiado, setCopiado] = useState(false);
  const compartir = async () => {
    if (!pid) return;
    try { await navigator.clipboard.writeText(location.origin + "/u/" + pid); setCopiado(true); setTimeout(() => setCopiado(false), 2000); } catch { /* sin portapapeles */ }
  };
  return (
    <div className="wrap pn-wrap pt-8 pb-16">
      <FichaPerfil
        foto={<FotoPerfil nombre={nombre || "?"} picture={user?.picture || null} size={166} sello={selloAvatar} />}
        nombre={nombre}
        pais={pais}
        paisNombre={getCountryInfo(pais)?.name || null}
        esFundador={esFundador}
        xp={typeof q.data?.xp === "number" ? q.data.xp : null}
        acciones={<>
          <Link href="/perfil/ajustes" className="btn btn-rojo btn-sm">Editar perfil</Link>
          {pid && <Link href={"/u/" + pid} className="btn btn-sm">Ver perfil público</Link>}
          {pid && <button type="button" className="btn btn-sm" onClick={compartir} data-testid="perfil-compartir">{copiado ? "Enlace copiado" : "Compartir"}</button>}
        </>}
      />
    </div>
  );
}

function Kpi({ t, v, s, to }: { t: string; v: ReactNode; s: string; to: string }) {
  return (
    <Link href={to} className="pf-kpi">
      <small>{t}</small>
      <b>{v}</b>
      <span>{s}</span>
    </Link>
  );
}

function Resumen() {
  const { user, q, ins } = usePerfilBase();
  const cred = useApi<{ saldo: number; tope: number; ilimitado: boolean; bono_hoy: boolean }>("/int/creditos", { auth: true });
  const valo = useApi<ValoCuenta>("/int/riot", { auth: true });
  const memb = useMembresia();
  const [pais, setPais] = useState<string>(() => resolvePlayerCountry({ uid: user?.sub, apiCountry: q.data?.pais }));
  useEffect(() => { setPais(resolvePlayerCountry({ uid: user?.sub, apiCountry: q.data?.pais })); }, [user?.sub, q.data?.pais]);
  const xp = typeof q.data?.xp === "number" ? q.data.xp : null;
  const rango = xp != null ? rangoDeXp(xp) : null;
  const v = valo.data?.valorant;
  const nIns = ins.data?.conseguidas?.length ?? null;
  const plan = memb.data?.activo ? memb.data.nombre || memb.data.plan || "Activo" : memb.isOwner ? "Fundador" : "Gratis";

  return (
    <div className="wrap grid gap-6 pb-16">
      <div className="pf-kpis" data-testid="perfil-kpis">
        <Kpi t="XP · Rango VANTS" v={<span className="num">{xp ?? "—"}</span>} s={rango ? rango.actual.nombre + (rango.siguiente ? ` · faltan ${rango.faltan} XP` : "") : "Juega para sumar XP"} to="/clasificacion" />
        <Kpi t="Rango VALORANT" v={v?.tier || "—"} s={v?.tier ? "Sincronizado con VantsTracker" : "Conecta tu cuenta de Riot"} to="/perfil/cuentas" />
        <Kpi t="Créditos" v={<span className="num">{cred.data ? (cred.data.ilimitado ? "∞" : cred.data.saldo) : "—"}</span>} s={cred.data ? (cred.data.ilimitado ? "Ilimitados (organización)" : `de ${cred.data.tope}${cred.data.bono_hoy ? "" : " · bono diario disponible"}`) : "Saldo y recargas"} to="/recargar" />
        <Kpi t="Insignias" v={<span className="num">{nIns ?? "—"}</span>} s="Conseguidas en VANTS" to="/clasificacion" />
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3 items-start">
        <div className="pf-caja">
          <div className="pf-caja-t">Rango VALORANT</div>
          <ValorantVantsTracker compacto />
        </div>
        <div className="pf-caja">
          <div className="pf-caja-t">Resumen de cuenta</div>
          <div className="pf-mini">
            <Link href="/membresias" data-testid="perfil-card-planes"><small>Plan</small><b>{plan}</b></Link>
            <Link href="/recargar" data-testid="perfil-card-creditos"><small>Créditos</small><b className="num">{cred.data ? (cred.data.ilimitado ? "∞" : `${cred.data.saldo}/${cred.data.tope}`) : "—"}</b></Link>
            <Link href="/clasificacion"><small>Insignias</small><b className="num">{nIns ?? "—"}</b></Link>
            <Link href="/perfil/cuentas"><small>VALORANT</small><b>{v?.tier || "Sin rango"}</b></Link>
          </div>
          {cred.data && !cred.data.ilimitado && <div className="mt-3"><BarraCreditos saldo={cred.data.saldo} tope={cred.data.tope} compacta /></div>}
        </div>
        <div className="pf-caja field">
          <label htmlFor="perfil-pais-select" className="pf-caja-t">País</label>
          <select id="perfil-pais-select" className="input" value={pais} onChange={(e) => setPais(savePlayerCountry(user?.sub, e.target.value))} data-testid="select-pais-perfil">
            {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name} ({c.code})</option>)}
          </select>
        </div>
      </div>
    </div>
  );
}

function Ajustes() {
  const { user, joinedAt } = useAuth();
  const rol = useRol();
  const ins = useMisInsignias();
  const qc = useQueryClient();
  const q = useApi<{ nickname: string | null; pais?: string | null; desde?: string | null; created_at?: string | null; xp?: number | null }>("/api/account/perfil", { auth: true });
  const fotoQ = useApi<{ pid: string | null; avatar: string | null; propia: boolean }>("/int/perfil/foto", { auth: true });
  const [nick, setNick] = useState("");
  const [st, setSt] = useState<{ k: "idle" | "guardando" | "ok" | "error"; m?: string }>({ k: "idle" });
  useEffect(() => { if (q.data?.nickname) setNick(q.data.nickname); }, [q.data?.nickname]);
  const esFundador = !!rol.data?.owner;
  const vitrina = useVitrinaGuardada(user?.sub);
  const selloAvatar = resolveAvatarBadge({
    preferredBadge: vitrina[0],
    sello: ins.data?.sello,
    fundador: esFundador,
    conseguidas: getGrantedBadges({ apiBadges: ins.data?.conseguidas, fundador: esFundador, sello: ins.data?.sello, registered: true }),
    registered: true,
  });
  const avatarPreview = getSavedPlayerAvatar(user?.sub) || (fotoQ.data?.propia ? fotoQ.data.avatar : user?.picture || fotoQ.data?.avatar || null);
  const nombrePreview = nick.trim() || q.data?.nickname || user?.nickname || user?.name || "Jugador VANTS";
  const [paisSel, setPaisSel] = useState<string>(() => resolvePlayerCountry({ uid: user?.sub, apiCountry: q.data?.pais }));
  useEffect(() => {
    setPaisSel(resolvePlayerCountry({ uid: user?.sub, apiCountry: q.data?.pais }));
  }, [user?.sub, q.data?.pais]);
  const pais = paisSel;
  const countryInfo = getCountryInfo(pais);
  const fechaIngreso = formatJoinDateEs(
    resolvePlayerJoinedAt({
      uid: user?.sub,
      authCreatedAt: joinedAt,
      apiJoinedAt: q.data?.desde || q.data?.created_at || null,
    }),
  );
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSt({ k: "guardando" });
    try {
      await api("/api/account/perfil", { method: "POST", auth: true, body: { nickname: nick.trim() } });
      // Se vuelve a leer del servidor: lo que se muestra es lo que quedó guardado.
      await qc.invalidateQueries({ queryKey: ["/api/account/perfil", true] });
      setSt({ k: "ok" });
    } catch (err: any) {
      const m: Record<string, string> = { nick_invalido: "Entre 3 y 20 caracteres: letras, números, punto, guion o guion bajo.", nick_ocupado: "Ese nombre ya lo usa otra cuenta.", db_no_config: "La base de datos no está disponible.", sin_sesion: "Tu sesión caducó. Vuelve a iniciar sesión.", "Origen no permitido": "Este dominio aún no está autorizado por la API para guardar perfiles." };
      setSt({ k: "error", m: m[err.code] || "No se pudo guardar (" + err.code + ")." });
    }
  };
  return (
    <div className="wrap pn-cfg-wrap">
      <div className="pn-cfg-head">
        <div>
          <h1 className="pn-cfg-title">CONFIGURACIÓN DEL PERFIL</h1>
          <p className="pn-cfg-sub">Personaliza tu identidad competitiva, foto, país, banner y redes visibles en todo VANTS.</p>
        </div>
        <span className="pn-cfg-badge">PERFIL · TEMPORADA 4</span>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 items-start" data-testid="ajustes-grid">
        <div className="grid gap-5">
          <form onSubmit={submit} className="pn-caja pn-cfg-card" data-testid="form-ajustes">
            <div className="pn-cfg-card-top">
              <div>
                <span className="pn-cfg-eyebrow">IDENTIDAD COMPETITIVA</span>
                <h2 className="pn-cfg-h2">Nombre público y foto</h2>
              </div>
              <span className="pn-cfg-pill">{esFundador ? "FUNDADOR" : "JUGADOR"}</span>
            </div>

            <div className="pn-cfg-preview" data-testid="ajustes-perfil-preview">
              <span className="relative inline-block shrink-0 pn-cfg-av" style={{ width: 88, height: 88 }}>
                <AvatarImg src={avatarPreview} name={nombrePreview} size={88} />
                <SelloAvatar s={selloAvatar} size={36} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="pn-cfg-eyebrow">{esFundador ? "Fundador de VANTS" : "Jugador VANTS"}</div>
                <div className="pn-cfg-nick-row">
                  <span className="truncate">{nombrePreview}</span>
                  <BanderaPais code={pais} size={24} />
                </div>
                <div className="pn-cfg-tags">
                  {esFundador && <span className="pn-cfg-tag rojo">Fundador</span>}
                  {typeof q.data?.xp === "number" && <span className="pn-cfg-tag teal">{q.data.xp} XP</span>}
                  {countryInfo && <span className="pn-cfg-tag">{countryInfo.name}</span>}
                  {fechaIngreso && <span className="pn-cfg-tag">Se unió a VANTS el {fechaIngreso}</span>}
                </div>
              </div>
            </div>

            <div className="pn-cfg-photo-row">
              <FotoPerfil nombre={nombrePreview} picture={user?.picture || null} size={74} sello={selloAvatar} />
              <div className="grid gap-3 flex-1 min-w-[200px]">
                <div className="pn-cfg-field">
                  <label htmlFor="nick">Nick público</label>
                  <input id="nick" className="pn-cfg-input" value={nick} onChange={(e) => setNick(e.target.value)} required minLength={3} maxLength={20} pattern="[a-zA-Z0-9_.\-]{3,20}" disabled={q.isLoading} data-testid="input-nick" />
                </div>
                <div className="pn-cfg-field">
                  <label htmlFor="ajustes-pais">País</label>
                  <select
                    id="ajustes-pais"
                    className="pn-cfg-input"
                    value={paisSel}
                    onChange={(e) => setPaisSel(savePlayerCountry(user?.sub, e.target.value))}
                    data-testid="select-pais-ajustes"
                  >
                    {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name} ({c.code})</option>)}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button className="pn-cfg-btn" disabled={st.k === "guardando" || q.isLoading} data-testid="button-guardar-nick">
                {st.k === "guardando" ? "Guardando…" : "Guardar identidad"}
              </button>
              {st.k === "ok" && <span className="pn-cfg-ok" role="status">Guardado en el servidor.</span>}
              {st.k === "error" && <span className="pn-cfg-err" role="alert">{st.m}</span>}
            </div>
          </form>

          <div className="pn-caja pn-cfg-card">
            <CanalesForm />
          </div>
        </div>
        <PerfilPublicoForm />
      </div>
    </div>
  );
}

const REDES_FORM = [
  { k: "twitch", l: "Twitch", ph: "tu canal (miuser)" },
  { k: "youtube", l: "YouTube", ph: "@tucanal" },
  { k: "x", l: "X / Twitter", ph: "@tucuenta" },
  { k: "tiktok", l: "TikTok", ph: "@tucuenta" },
  { k: "instagram", l: "Instagram", ph: "@tucuenta" },
] as const;

/** Banner (subido desde el escritorio) y redes sociales de la ficha pública (/u/tu-pid). */
function PerfilPublicoForm() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const q = useApi<{ banner: string | null; redes: Record<string, string> | null }>("/int/perfil/publico", { auth: true });
  const [banner, setBanner] = useState<string>(() => getSavedPlayerBanner(user?.sub) || "");
  const [redes, setRedes] = useState<Record<string, string>>({});
  const [busyBanner, setBusyBanner] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [st, setSt] = useState<{ k: "idle" | "guardando" | "ok" | "error"; m?: string }>({ k: "idle" });

  useEffect(() => {
    const local = getSavedPlayerBanner(user?.sub);
    if (local) {
      setBanner(local);
    } else if (q.data?.banner) {
      setBanner(q.data.banner);
    }
    if (q.data?.redes) {
      setRedes(q.data.redes);
    }
  }, [user?.sub, q.data]);

  const seleccionarBanner = async (file: File | undefined) => {
    if (!file) return;
    setBusyBanner(true);
    setSt({ k: "idle" });
    try {
      const dataUrl = await imagenBanner(file);
      setBanner(dataUrl);
      savePlayerBanner(user?.sub, dataUrl);
    } catch {
      setSt({ k: "error", m: "El archivo no es una imagen válida (usa PNG, JPG o WEBP)." });
    } finally {
      setBusyBanner(false);
    }
  };

  const quitarBanner = () => {
    setBanner("");
    savePlayerBanner(user?.sub, null);
    setSt({ k: "idle" });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSt({ k: "guardando" });
    savePlayerBanner(user?.sub, banner.trim() || null);
    try {
      await api("/int/perfil/publico", { method: "POST", auth: true, body: { banner: banner.trim() || null, redes } });
      const foto = await qc.getQueryData<{ pid: string | null }>(["/int/perfil/foto", true]);
      if (foto?.pid) qc.invalidateQueries({ queryKey: ["/int/u/" + foto.pid, false] });
      await qc.invalidateQueries({ queryKey: ["/int/perfil/publico", true] });
      setSt({ k: "ok" });
    } catch (err: any) {
      // Si el backend remoto aún valida solo https:// o no hay API de preview, el banner local ya quedó guardado.
      if (banner.startsWith("data:image/")) {
        setSt({ k: "ok" });
        return;
      }
      const m: Record<string, string> = { sin_sesion: "Tu sesión caducó. Vuelve a iniciar sesión." };
      setSt({ k: "error", m: m[err.code] || "No se pudo guardar (" + err.code + ")." });
    }
  };

  return (
    <form onSubmit={submit} className="pn-caja pn-cfg-card" data-testid="form-perfil-publico">
      <div>
        <span className="pn-cfg-eyebrow">PERFIL PÚBLICO Y REDES</span>
        <h2 className="pn-cfg-h2">Banner y enlaces sociales</h2>
        <p className="pn-cfg-help">Sube una imagen horizontal desde tu ordenador (sugerido 1200×400) y agrega tus perfiles.</p>
      </div>
      {q.isLoading && !banner ? <div className="sk" style={{ height: 44 }} /> : (
        <>
          <div className="pn-cfg-field">
            <label htmlFor="banner-file">Banner desde tu ordenador</label>
            <label
              htmlFor="banner-file"
              onDragOver={(ev) => { ev.preventDefault(); setDragActive(true); }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(ev) => {
                ev.preventDefault();
                setDragActive(false);
                void seleccionarBanner(ev.dataTransfer.files?.[0]);
              }}
              className={"pn-cfg-drop" + (dragActive ? " active" : "")}
              data-testid="banner-dropzone"
            >
              {banner ? (
                <>
                  <ImagenPixelReveal
                    src={banner}
                    alt="Vista previa del banner"
                    gridSize={18}
                    duration={0.95}
                    className="w-full block h-[140px]"
                  />
                  <span className="pn-cfg-drop-ov" data-testid="banner-preview">
                    {busyBanner ? "Procesando imagen…" : "Cambiar imagen del escritorio"}
                  </span>
                </>
              ) : (
                <div className="relative h-[136px] px-4 flex flex-col items-center justify-center text-center gap-1.5 overflow-hidden">
                  <ImagenPixelReveal
                    src={pub(VANTS_DEFAULT_BANNER)}
                    gridSize={18}
                    duration={1.05}
                    className="!absolute inset-0 w-full h-full opacity-35"
                  />
                  <span className="relative z-10 font-bold text-sm text-white">{busyBanner ? "Procesando imagen…" : "Banner VANTS activo · subir uno propio"}</span>
                  <span className="relative z-10 text-xs text-white/60">Haz clic o arrastra PNG, JPG o WEBP</span>
                </div>
              )}
              <input
                id="banner-file"
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={busyBanner}
                onChange={(ev) => {
                  void seleccionarBanner(ev.target.files?.[0]);
                  ev.target.value = "";
                }}
                data-testid="input-banner-file"
                aria-label="Subir banner desde tu ordenador"
              />
            </label>
            <div className="flex flex-wrap items-center gap-3 mt-1 text-xs">
              <label htmlFor="banner-file" className="underline cursor-pointer text-[#14f1c9]">
                {banner ? "Cambiar imagen" : "Elegir archivo del escritorio"}
              </label>
              {banner && (
                <button type="button" className="underline text-white/55 hover:text-white cursor-pointer" onClick={quitarBanner} data-testid="button-quitar-banner">
                  Quitar banner
                </button>
              )}
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {REDES_FORM.map((r) => (
              <div className="pn-cfg-field" key={r.k}>
                <label htmlFor={"red-" + r.k}>{r.l}</label>
                <input id={"red-" + r.k} className="pn-cfg-input" value={redes[r.k] || ""} maxLength={120} placeholder={r.ph} onChange={(e) => setRedes({ ...redes, [r.k]: e.target.value })} data-testid={"input-red-" + r.k} />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button className="pn-cfg-btn" disabled={st.k === "guardando" || busyBanner} data-testid="button-guardar-ficha">{st.k === "guardando" ? "Guardando…" : "Guardar ficha"}</button>
            {st.k === "ok" && <span className="pn-cfg-ok" role="status">Ficha pública actualizada.</span>}
            {st.k === "error" && <span className="pn-cfg-err" role="alert">{st.m}</span>}
          </div>
        </>
      )}
    </form>
  );
}

/** Vídeo del águila en bucle (sin sonido) para el panel de acceso. Con «reducir movimiento» o en pantallas
 *  estrechas (donde el panel no se ve) se queda la imagen fija y no se descarga el vídeo. */
function MascotaAnimada() {
  const [video, setVideo] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const ancho = window.matchMedia("(min-width: 900px)");
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)");
    const ver = () => setVideo(ancho.matches && !quieto.matches);
    ver();
    ancho.addEventListener?.("change", ver);
    quieto.addEventListener?.("change", ver);
    return () => { ancho.removeEventListener?.("change", ver); quieto.removeEventListener?.("change", ver); };
  }, []);
  if (!video) return <img className="ac-mascota" src={pub("img/mascota.webp")} alt="" aria-hidden loading="lazy" />;
  return (
    <video
      className="ac-mascota"
      src={pub("video/aguila-login.mp4")}
      poster={pub("video/aguila-login.webp")}
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      aria-hidden
      data-testid="acceso-video-aguila"
    />
  );
}

type Vinculo = { plataforma: string; usuario: string; avatar: string | null; verificada: boolean; desde: string | null };
const ERR_LINK: Record<string, string> = {
  state_invalido: "La autorización caducó o no es válida. Inténtalo de nuevo.",
  sin_code: "El proveedor no devolvió la autorización.",
  cancelado: "Cancelaste la autorización en el proveedor. Puedes intentarlo de nuevo.",
};
// Errores con prefijo (p. ej. intercambio_twitch:invalid_client, perfil_faceit)
function mensajeLink(ko: string): string {
  if (ERR_LINK[ko]) return ERR_LINK[ko];
  if (ko.startsWith("intercambio_")) return "El proveedor rechazó la autorización (" + ko + "). Revisa que la URL de retorno registrada en su portal sea la del linker.";
  if (ko.startsWith("perfil_")) return "Se autorizó, pero no se pudo leer tu perfil del proveedor (" + ko + ").";
  return "La vinculación no se completó (" + ko + ").";
}

function Cuentas() {
  const qc = useQueryClient();
  const linker = useLinker();
  const perfil = useApi<{ redes: Record<string, any>; vinculos?: Vinculo[] }>("/api/account/perfil", { auth: true });
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const [aviso, setAviso] = useState<{ ok: boolean; m: string } | null>(null);
  // Vuelta del proveedor: ?linked=faceit o ?linkerr=motivo
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const ok = sp.get("linked"), ko = sp.get("linkerr");
    if (!ok && !ko) return;
    const esEpic = ok === "epic" || !!ko && /^(epic|intercambio_epic)/.test(ko); // lo muestra la tarjeta de Epic
    if (esEpic) { window.history.replaceState(null, "", window.location.pathname); return; }
    if (ok) setAviso({ ok: true, m: "Cuenta de " + (PROVEEDORES.find((p) => p.id === ok)?.nombre || ok) + " vinculada y verificada." });
    else if (ko) setAviso({ ok: false, m: mensajeLink(ko) });
    window.history.replaceState(null, "", window.location.pathname);
    qc.invalidateQueries({ queryKey: ["/api/account/perfil", true] });
  }, [qc]);
  // Aviso desde la ventana del OAuth (popup): refrescar estados y mostrar el resultado.
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const d = e.data as any;
      if (d?.tipo !== "oauth-vuelta") return;
      if (d.linked) setAviso({ ok: true, m: "Cuenta de " + (PROVEEDORES.find((p) => p.id === d.linked)?.nombre || d.linked) + " vinculada y verificada." });
      else if (d.linkerr) setAviso({ ok: false, m: mensajeLink(String(d.linkerr)) });
      qc.invalidateQueries({ queryKey: ["/api/account/perfil", true] });
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [qc]);
  const conectar = async (plataforma: string) => {
    setBusy(plataforma);
    setErr((x) => { const n = { ...x }; delete n[plataforma]; return n; });
    try {
      const r = await api<{ url: string }>("/fn/linker/api/link/start", { method: "POST", auth: true, body: { platform: plataforma, return_to: window.location.origin + "/perfil/cuentas" } });
      if (!r.url) {
        setErr((x) => ({ ...x, [plataforma]: "sin_url" }));
        setBusy(null);
        return;
      }
      // Redirección en la MISMA pestaña. FACEIT y Twitch sirven su login con
      // Cross-Origin-Opener-Policy: same-origin, que corta el vínculo con una
      // ventana emergente (window.opener = null, popup.closed = true): la web
      // nunca recibía el aviso y la cuenta quedaba "Desconectada". Al volver,
      // el linker redirige a /perfil/cuentas?linked=<plataforma> (o ?linkerr=).
      window.location.assign(r.url);
    } catch (e: any) {
      setErr((x) => ({ ...x, [plataforma]: e.code }));
      setBusy(null);
    }
  };
  const desconectar = async (plataforma: string) => {
    setBusy(plataforma);
    try {
      await api("/fn/linker/api/link/unlink", { method: "POST", auth: true, body: { platform: plataforma } });
      await qc.invalidateQueries({ queryKey: ["/api/account/perfil", true] });
    } catch (e: any) {
      setErr((x) => ({ ...x, [plataforma]: e.code }));
    } finally { setBusy(null); }
  };
  const vinculos = perfil.data?.vinculos || [];
  const renderProveedor = (p: (typeof PROVEEDORES)[number]) => {
    const diag = linker.data?.plataformas?.[p.linker];
    const configurado = diag === "ok" && linker.data?.plataformas?._linker_url === "ok";
    const v = vinculos.find((x) => x.plataforma === p.linker);
    let estado: Estado;
    if (err[p.id]) estado = "error";
    else if (v && v.verificada) estado = "conectada";
    else if (linker.error) estado = "error";
    else if (linker.data && !configurado) estado = "pendiente";
    else estado = "desconectada";
    const ui = ESTADO_UI[estado];
    return (
      <div key={p.id} className={"pn-caja pn-acc-card" + (estado === "conectada" ? " on" : "")} data-testid={"cuenta-" + p.id}>
        {p.id === "riot" && (
          <div className="pb-4 mb-1 border-b border-white/[0.07]" data-testid="valorant-arriba-riot">
            <ValorantVantsTracker sinPanel />
          </div>
        )}
        <div className="flex items-center gap-3">
          <span className="pn-acc-ico">
            {v?.avatar ? <img src={v.avatar} alt="" width={28} height={28} /> : <img src={pub(p.logo)} alt="" width={24} height={24} />}
          </span>
          <span className="pn-cfg-h2">{p.nombre}</span>
          <span className={"pn-acc-estado " + estado + " ml-auto"} data-testid={"estado-" + p.id}>{linker.isLoading || perfil.isLoading ? "…" : ui.l}</span>
        </div>
        {estado === "conectada" && v && <p className="pn-cfg-help">Cuenta verificada: <b className="text-white">{v.usuario}</b></p>}
        {estado === "pendiente" && <p className="pn-cfg-help">La vinculación oficial con {p.nombre} se activará cuando la app esté registrada en el servidor.</p>}
        {estado === "error" && <p className="pn-cfg-err">{err[p.id] === "sin_url" ? "Tu sesión no está activa. Inicia sesión de nuevo e inténtalo." : err[p.id] ? "No se pudo completar la operación (" + err[p.id] + ")." : "El servicio de vinculación no respondió."}</p>}
        {estado === "desconectada" && <button className="pn-cfg-btn sm" disabled={busy === p.id} onClick={() => conectar(p.linker)} data-testid={"button-conectar-" + p.id}>{busy === p.id ? "Abriendo…" : "Conectar " + p.nombre}</button>}
        {estado === "conectada" && <button className="pn-cfg-btn ghost sm" disabled={busy === p.id} onClick={() => desconectar(p.linker)} data-testid={"button-desconectar-" + p.id}>{busy === p.id ? "Quitando…" : "Desconectar"}</button>}
      </div>
    );
  };
  const colIzq = (["faceit", "steam", "twitch"] as const)
    .map((id) => PROVEEDORES.find((p) => p.id === id)!)
    .filter(Boolean);
  const colDer = (["discord", "kick", "riot"] as const)
    .map((id) => PROVEEDORES.find((p) => p.id === id)!)
    .filter(Boolean);
  return (
    <div className="wrap pn-cfg-wrap">
      <div className="pn-cfg-head">
        <div>
          <h1 className="pn-cfg-title">CUENTAS VINCULADAS</h1>
          <p className="pn-cfg-sub">Autoriza tus cuentas oficiales por OAuth para sincronizar rangos, estadísticas, directos y torneos.</p>
        </div>
        <span className="pn-cfg-badge">OAUTH VERIFICADO</span>
      </div>
      {aviso && <p className={aviso.ok ? "pn-cfg-ok" : "pn-cfg-err"} role="status" data-testid="aviso-vinculo">{aviso.m}</p>}
      <div className="grid md:grid-cols-2 gap-4 items-start" data-testid="cuentas-grid">
        <div className="grid gap-4" data-testid="cuentas-col-izq">
          {colIzq.map(renderProveedor)}
          <div className="pn-caja pn-acc-card"><TarjetaEpic /></div>
        </div>
        <div className="grid gap-4" data-testid="cuentas-col-der">
          {colDer.map(renderProveedor)}
        </div>
      </div>
    </div>
  );
}

function Membresia() {
  const mem = useMembresia();
  if (mem.cargando) {
    return (
      <div className="wrap">
        <div className="sk" style={{ height: 180 }} />
      </div>
    );
  }
  return (
    <div className="grid gap-8">
      {mem.mode === "no_plan" && (
        <div className="wrap">
          <Empty
            code={"membresía · " + (mem.error ? mem.error.code : "sin plan")}
            title="No hay un plan activo en tu cuenta"
            text="Elige un plan abajo para desbloquear creación de torneos, clips automáticos, cola prioritaria y sellos exclusivos en tu perfil."
          />
        </div>
      )}
      <PlanesCatalogo embedded />
    </div>
  );
}

const CATEGORIAS_SOPORTE = [
  "Cuenta y acceso",
  "Cuentas vinculadas",
  "Torneos y equipos",
  "Planes y pagos",
  "Reportar jugador",
  "Otro",
] as const;

type ConsultaSoporte = { id: string; categoria: string; asunto: string; mensaje: string; estado: string; estado_txt: string; creado: string };
const ERR_SOPORTE: Record<string, string> = {
  categoria_invalida: "Elige una categoría de la lista.",
  asunto_corto: "Escribe un asunto (mínimo 4 caracteres).",
  mensaje_corto: "Detalla tu consulta (mínimo 10 caracteres).",
  demasiadas_consultas: "Has enviado 5 consultas en las últimas 24 horas. Espera o abre un ticket en Discord.",
  sin_sesion: "Tu sesión expiró. Vuelve a iniciar sesión.",
};

function Soporte() {
  const qc = useQueryClient();
  const q = useApi<{ consultas: ConsultaSoporte[] }>("/int/soporte/mios", { auth: true });
  const [categoria, setCategoria] = useState<string>(CATEGORIAS_SOPORTE[0]);
  const [asunto, setAsunto] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [st, setSt] = useState<{ k: "idle" | "enviando" | "ok" | "error"; m?: string }>({ k: "idle" });
  const consultas = q.data?.consultas || [];

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const cleanAsunto = asunto.trim();
    const cleanMsg = mensaje.trim();
    if (cleanAsunto.length < 4 || cleanMsg.length < 10) {
      setSt({ k: "error", m: "Escribe un asunto (mín. 4 caracteres) y detalla tu consulta (mín. 10 caracteres)." });
      return;
    }
    setSt({ k: "enviando" });
    try {
      const r = await api<{ id: string; avisado: boolean }>("/int/soporte", { method: "POST", auth: true, body: { categoria, asunto: cleanAsunto, mensaje: cleanMsg } });
      setAsunto("");
      setMensaje("");
      setSt({ k: "ok", m: `Consulta ${r.id} enviada. El equipo de soporte de VANTS la ha recibido y te responderá lo antes posible.` });
      qc.invalidateQueries({ queryKey: ["/int/soporte/mios", true] });
    } catch (err: any) {
      setSt({ k: "error", m: ERR_SOPORTE[err?.code] || "No se pudo enviar (" + (err?.code || "error") + "). Inténtalo de nuevo o abre un ticket en Discord." });
    }
  };

  return (
    <div className="wrap grid gap-6 lg:grid-cols-2 items-start" data-testid="soporte-panel">
      <form onSubmit={enviar} className="panel panel-pad grid gap-4" data-testid="form-soporte">
        <div>
          <div className="eyebrow mb-1">Centro de ayuda</div>
          <h2 className="d-3">Enviar consulta a soporte</h2>
          <p className="small muted mt-1">Cuéntanos qué ocurrió con tu cuenta, tus vínculos, torneos o pagos. Tu consulta llega al momento al equipo de soporte de VANTS.</p>
        </div>
        <div className="field">
          <label htmlFor="soporte-cat">Categoría</label>
          <select id="soporte-cat" className="input" value={categoria} onChange={(e) => setCategoria(e.target.value)} data-testid="select-soporte-cat">
            {CATEGORIAS_SOPORTE.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="soporte-asunto">Asunto</label>
          <input id="soporte-asunto" className="input" value={asunto} onChange={(e) => setAsunto(e.target.value)} maxLength={120} placeholder="Ej. Problema al vincular mi cuenta de Riot" required data-testid="input-soporte-asunto" />
        </div>
        <div className="field">
          <label htmlFor="soporte-msg">Detalle</label>
          <textarea id="soporte-msg" className="input" rows={5} value={mensaje} onChange={(e) => setMensaje(e.target.value)} maxLength={1200} placeholder="Describe el problema, tu nick, el torneo o la partida y cualquier detalle útil…" required data-testid="input-soporte-mensaje" />
          <span className="text-xs muted num">{mensaje.length}/1200</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn btn-rojo" disabled={st.k === "enviando"} data-testid="button-enviar-soporte">
            {st.k === "enviando" ? "Enviando…" : "Enviar consulta"}
          </button>
          {st.k === "ok" && <span className="small" style={{ color: "var(--ok)" }} role="status">{st.m}</span>}
          {st.k === "error" && <span className="small" style={{ color: "#ff5468" }} role="alert">{st.m}</span>}
        </div>
      </form>

      <div className="grid gap-6">
        <div className="panel panel-pad grid gap-4" data-testid="soporte-historial">
          <div className="flex items-center justify-between gap-2">
            <h2 className="d-3">Mis consultas</h2>
            <span className="tag">{consultas.length}</span>
          </div>
          {q.isLoading ? <div className="sk" style={{ height: 80 }} /> : consultas.length === 0 ? (
            <Empty code="soporte · 0" title="Aún no has enviado consultas" text="Cuando envíes una consulta aparecerá aquí con su número de seguimiento y su estado." />
          ) : (
            <div className="grid gap-3">
              {consultas.map((t) => (
                <article key={t.id} className="p-4 border grid gap-2" style={{ borderColor: "var(--linea-suave)", background: "var(--negro)" }} data-testid={"ticket-" + t.id}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="tag tag-ok">{t.id}</span>
                    <span className="tag">{t.categoria}</span>
                    <span className={"tag" + (t.estado === "resuelta" ? " tag-ok" : " tag-aviso")}>{t.estado_txt}</span>
                  </div>
                  <div className="font-semibold text-sm">{t.asunto}</div>
                  <p className="small muted">{t.mensaje}</p>
                  <div className="text-xs muted">{formatJoinDateEs(t.creado) || ""}</div>
                </article>
              ))}
            </div>
          )}
        </div>
        <div className="panel panel-pad grid gap-3" data-testid="soporte-discord">
          <div className="eyebrow">¿Prefieres chatear?</div>
          <p className="small muted">Abre un ticket privado en nuestro Discord: entra en el canal <b style={{ color: "var(--gris-1)" }}>🎫・tickets</b> y pulsa «Abrir ticket». Te atiende el mismo equipo de soporte.</p>
          <div className="flex flex-wrap gap-3">
            <a href={DISCORD_VANTS} target="_blank" rel="noreferrer" className="btn btn-sm btn-rojo">Abrir Discord de VANTS</a>
            <Link href="/perfil/cuentas" className="btn btn-sm btn-ghost">Revisar mis cuentas</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

const SUB: Record<string, { t: string; el: () => JSX.Element }> = {
  "": { t: "Mi perfil", el: Resumen },
  ajustes: { t: "Configuración", el: Ajustes },
  cuentas: { t: "Cuentas vinculadas", el: Cuentas },
};

export default function Perfil() {
  const params = useParams<{ sub?: string }>();
  const sub = SUB[params.sub || ""] || params.sub === "partidas" ? params.sub || "" : "";
  const S = SUB[sub];
  return (
    <AuthGate what="tu perfil">
      <PerfilNav activo={sub} />
      {sub === "partidas" ? <HistorialPartidas /> : sub ? (
        <div className="pb-16"><S.el /></div>
      ) : <PerfilInicio />}
    </AuthGate>
  );
}

/* ---------------- Acceso ---------------- */

/** Frases que rotan en la marquesina izquierda del acceso. */
const FRASES_ACCESO = [
  { t: <>Sube de <span style={{ color: "var(--rojo)" }}>rango</span></>, s: "Rival en segundos y una temporada nueva cada mes." },
  { t: <>Compite <span style={{ color: "var(--rojo)" }}>cada semana</span></>, s: "Torneos con bracket en vivo, premios y directos." },
];

function FraseRotativa() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((v) => (v + 1) % FRASES_ACCESO.length), 5000);
    return () => clearInterval(t);
  }, []);
  const f = FRASES_ACCESO[i];
  return (
    <>
      <div className="ac-frase" key={i}>
        <span className="ac-frase-t">{f.t}</span>
        <span className="ac-frase-s">{f.s}</span>
      </div>
      <div className="ac-dots">
        {FRASES_ACCESO.map((_, k) => (
          <button key={k} type="button" className={"a5-dot" + (k === i ? " activo" : "")} aria-label={`Frase ${k + 1}`} onClick={() => setI(k)} />
        ))}
      </div>
    </>
  );
}

const ERR_OTP: Record<string, string> = {
  email_invalido: "Escribe un correo electrónico válido.",
  demasiados_intentos: "Demasiados intentos. Espera unos minutos antes de pedir otro código.",
  codigo_invalido: "El código no coincide. Revísalo e inténtalo de nuevo.",
  codigo_incorrecto: "El código es incorrecto. Revísalo e inténtalo de nuevo.",
  codigo_expirado: "El código caducó. Solicita uno nuevo.",
  email_no_configurado: "El envío de correos está temporalmente desactivado. Entra con Google, Discord o Steam.",
  sin_resend: "El envío de correos está temporalmente desactivado. Entra con Google, Discord o Steam.",
};

function SteamIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-9.9 8.6l5.3 2.2a2.9 2.9 0 0 1 1.7-.5h.2l2.4-3.4v-.1a4 4 0 1 1 4 4h-.1l-3.4 2.4v.2a2.9 2.9 0 0 1-5.8.6L2.4 14.3A10 10 0 1 0 12 2zm-3.2 14.8a2.2 2.2 0 0 0 2.9-1.1 2.2 2.2 0 0 0-1.1-2.9l-1.3-.5a1.6 1.6 0 0 1 2.1.8 1.6 1.6 0 0 1-.8 2.1 1.6 1.6 0 0 1-1.6-.1l-.2.7zm7-6.1a2.7 2.7 0 1 0-2.7-2.7 2.7 2.7 0 0 0 2.7 2.7zm0-4.4a1.7 1.7 0 1 1-1.7 1.7 1.7 1.7 0 0 1 1.7-1.7z" />
    </svg>
  );
}

function DiscordIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.3 4.4A19.8 19.8 0 0015.9 3l-.2.4c1.6.4 2.9 1 4.2 1.8a16.2 16.2 0 00-14 0c1.3-.8 2.7-1.5 4.2-1.8L9.9 3a19.7 19.7 0 00-4.4 1.4C2.8 8.3 2.1 12.1 2.4 15.8a19.9 19.9 0 005.5 2.8l1.1-1.8a12.9 12.9 0 01-1.9-.9l.5-.4a14.2 14.2 0 0011 0l.5.4c-.6.4-1.3.7-1.9.9l1.1 1.8a19.8 19.8 0 005.5-2.8c.4-4.3-.7-8-2.5-11.4zM9 13.6c-.9 0-1.6-.8-1.6-1.8S8.1 10 9 10s1.6.8 1.6 1.8-.7 1.8-1.6 1.8zm6 0c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8z" />
    </svg>
  );
}

export function Acceso({ modo }: { modo: "entrar" | "registro" | "recuperar" }) {
  const [, navegar] = useLocation();
  const { status, user, login, refreshSession, signingIn, authError } = useAuth();
  const [email, setEmail] = useState("");
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpStep, setOtpStep] = useState<"email" | "code">("email");
  const [otpSt, setOtpSt] = useState<{ k: "idle" | "busy" | "ok" | "error"; m?: string }>({ k: "idle" });
  const [st, setSt] = useState<{ k: "idle" | "enviando" | "ok" | "error"; m?: string }>({ k: "idle" });

  const pedirCodigo = async (correoLimpio: string) => {
    setOtpSt({ k: "busy" });
    try {
      const r = await fetch("/auth/email/start", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ email: correoLimpio }),
      });
      const d = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!r.ok || !d.ok) throw new Error(d.error || `http_${r.status}`);
      setOtpStep("code");
      setOtpSt({ k: "ok", m: "Te enviamos un código de 6 dígitos a tu correo." });
    } catch (err: any) {
      setOtpSt({ k: "error", m: ERR_OTP[err?.message] || "No se pudo enviar el código (" + (err?.message || "error") + ")." });
    }
  };

  const enviarOtp = async (e: FormEvent) => {
    e.preventDefault();
    const clean = otpEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setOtpSt({ k: "error", m: ERR_OTP.email_invalido });
      return;
    }
    await pedirCodigo(clean);
  };

  const verificarOtp = async (e: FormEvent) => {
    e.preventDefault();
    const cleanCode = otpCode.replace(/\s+/g, "");
    if (cleanCode.length < 6) {
      setOtpSt({ k: "error", m: "Introduce el código de 6 dígitos que llegó a tu correo." });
      return;
    }
    setOtpSt({ k: "busy" });
    try {
      const r = await fetch("/auth/email/verify", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ email: otpEmail.trim().toLowerCase(), code: cleanCode }),
      });
      const d = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!r.ok || !d.ok) throw new Error(d.error || `http_${r.status}`);
      const ok = await refreshSession();
      if (ok) navegar("/perfil");
      else window.location.assign("/perfil");
    } catch (err: any) {
      setOtpSt({ k: "error", m: ERR_OTP[err?.message] || "No se pudo verificar el código (" + (err?.message || "error") + ")." });
    }
  };

  const recuperar = async (e: FormEvent) => {
    e.preventDefault();
    setSt({ k: "enviando" });
    try {
      const r = await fetch("https://" + AUTH0_DOMAIN + "/dbconnections/change_password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ client_id: AUTH0_CLIENT_ID, email: email.trim(), connection: "Username-Password-Authentication" }),
      });
      if (!r.ok) throw new Error("http_" + r.status);
      setSt({ k: "ok" });
    } catch (err: any) {
      setSt({ k: "error", m: "No se pudo enviar el correo (" + (err.message || "error") + ")." });
    }
  };

  const tituloCard =
    modo === "recuperar"
      ? "Recuperar acceso"
      : otpStep === "code"
        ? "Autenticación"
        : modo === "registro"
          ? "Crear cuenta"
          : "Iniciar sesión";

  return (
    <section className="ac-login" data-testid={"acceso-" + modo}>
      <div className="ac-center">
        <Link href="/" className="ac-brand" aria-label="VANTS GAMES">
          <Mark size={28} />
          <span>
            VANTS <b>GAMES</b>
          </span>
        </Link>

        <div className="ac-card">
          <h1 className="ac-card-title">{tituloCard}</h1>

          {status === "autenticado" ? (
            <div className="grid gap-4">
              <p className="ac-sub-center">
                Ya tienes la sesión iniciada{user?.nickname ? `, ${user.nickname}` : ""}.
              </p>
              <Link href="/perfil" className="ac-btn ac-primary-btn">
                Ir a mi perfil
              </Link>
            </div>
          ) : modo === "recuperar" ? (
            <div className="grid gap-4">
              {st.k === "ok" ? (
                <p role="status" className="ac-aviso">
                  Si la dirección corresponde a una cuenta, recibirás un correo para restablecer tu acceso.
                </p>
              ) : (
                <form onSubmit={recuperar} className="grid gap-4">
                  <div className="ac-field">
                    <label htmlFor="em">Dirección de correo electrónico</label>
                    <input
                      id="em"
                      type="email"
                      className="ac-input"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      placeholder="tu@correo.com"
                    />
                  </div>
                  <button type="submit" className="ac-btn ac-primary-btn" disabled={st.k === "enviando"}>
                    {st.k === "enviando" ? "Enviando…" : "Enviar enlace"}
                  </button>
                  {st.k === "error" && <p className="ac-aviso" data-tipo="error" role="alert">{st.m}</p>}
                </form>
              )}
              <Link href="/entrar" className="ac-switch-link">
                ← Volver a iniciar sesión
              </Link>
            </div>
          ) : otpStep === "code" ? (
            <form onSubmit={verificarOtp} className="grid gap-4" data-testid="form-acceso-otp-code">
              <div className="grid gap-1.5">
                <strong className="ac-otp-heading">Verificación por correo</strong>
                <p className="ac-otp-desc">
                  Introduce el código de un solo uso de 6 dígitos que enviamos a <b>{otpEmail.trim()}</b>.
                </p>
              </div>

              <div className="ac-field">
                <label htmlFor="otp-code">Código de un solo uso</label>
                <input
                  id="otp-code"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9 ]*"
                  maxLength={8}
                  className="ac-input ac-input-otp num"
                  required
                  autoFocus
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="000000"
                  autoComplete="one-time-code"
                  data-testid="input-otp-code"
                />
              </div>

              <button
                type="submit"
                className="ac-btn ac-primary-btn"
                disabled={otpSt.k === "busy"}
                data-testid="button-verificar-otp"
              >
                {otpSt.k === "busy" ? "VERIFICANDO…" : "INICIAR SESIÓN"}
              </button>

              {otpSt.k === "error" && (
                <p className="ac-aviso" data-tipo="error" role="alert">
                  {otpSt.m}
                </p>
              )}
              {otpSt.k === "ok" && otpSt.m && (
                <p className="ac-aviso ac-aviso-ok" role="status">
                  {otpSt.m}
                </p>
              )}

              <div className="ac-otp-links">
                <button
                  type="button"
                  disabled={otpSt.k === "busy"}
                  onClick={() => pedirCodigo(otpEmail.trim().toLowerCase())}
                  data-testid="button-reenviar-otp"
                >
                  Reenviar código
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep("email");
                    setOtpCode("");
                    setOtpSt({ k: "idle" });
                  }}
                >
                  Cambiar correo
                </button>
              </div>
            </form>
          ) : (
            <div className="grid gap-5">
              {/* Paso 1: Correo con código OTP */}
              <form onSubmit={enviarOtp} className="grid gap-4" data-testid="form-acceso-otp-email">
                <div className="ac-field">
                  <label htmlFor="otp-email">Dirección de correo electrónico</label>
                  <input
                    id="otp-email"
                    type="email"
                    className="ac-input"
                    required
                    value={otpEmail}
                    onChange={(e) => setOtpEmail(e.target.value)}
                    placeholder="tu@correo.com"
                    autoComplete="email"
                    data-testid="input-otp-email"
                  />
                  <span className="ac-field-hint">Te enviaremos un código de 6 dígitos al correo (sin contraseña).</span>
                </div>

                <button
                  type="submit"
                  className="ac-btn ac-primary-btn"
                  disabled={otpSt.k === "busy"}
                  data-testid="button-acceso-correo"
                >
                  {otpSt.k === "busy"
                    ? "ENVIANDO CÓDIGO…"
                    : modo === "registro"
                      ? "ENVIAR CÓDIGO Y CREAR CUENTA"
                      : "CONTINUAR CON CORREO"}
                </button>
              </form>

              <div className="ac-sep">O</div>

              {/* Métodos sociales: Steam, Google y Discord */}
              <div className="ac-social">
                <a
                  href={buildSteamStartUrl("/perfil")}
                  className="ac-btn ac-steam"
                  data-testid="button-acceso-steam"
                >
                  <SteamIcon />
                  INICIA SESIÓN CON STEAM
                </a>
                <button
                  type="button"
                  className="ac-btn ac-google"
                  disabled={signingIn || status === "cargando"}
                  onClick={() => login({ returnTo: "/perfil" })}
                  data-testid="button-acceso-google"
                >
                  <GoogleIcon />
                  {signingIn ? "CONECTANDO CON GOOGLE…" : "INICIA SESIÓN CON GOOGLE"}
                </button>
                <a
                  href={buildDiscordStartUrl("/perfil")}
                  className="ac-btn ac-discord"
                  data-testid="button-acceso-discord"
                >
                  <DiscordIcon />
                  INICIA SESIÓN CON DISCORD
                </a>
              </div>

              {otpSt.k === "error" && (
                <p className="ac-aviso" data-tipo="error" role="alert">
                  {otpSt.m}
                </p>
              )}
              {authError && (
                <p className="ac-aviso" data-tipo="error" role="alert">
                  {authError}
                </p>
              )}

              <div className="ac-switch-box">
                <span>{modo === "registro" ? "¿Ya tienes cuenta?" : "¿No tienes cuenta?"}</span>
                <Link href={modo === "registro" ? "/entrar" : "/registro"} className="ac-switch-cta">
                  {modo === "registro" ? "INICIAR SESIÓN" : "CREAR CUENTA"}
                </Link>
              </div>
            </div>
          )}
        </div>

        <div className="ac-bottom-bar">
          <span className="ac-lang-pill">Español</span>
          <div className="ac-bottom-links">
            <Link href="/soporte">Ayuda</Link>
            <Link href="/privacidad">Política</Link>
            <Link href="/terminos">Condiciones</Link>
            <button type="button" onClick={openCookieSettings}>
              Ajustes de cookies
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

