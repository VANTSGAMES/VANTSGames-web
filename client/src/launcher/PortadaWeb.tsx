import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/lib/auth";
import { getAuthToken } from "@/lib/api";
import { abrirAsistente } from "@/lib/panel";
import { PaginaValorant } from "./PaginaValorant";
import { ClipsEstudio, type ClipEstudio } from "./ClipsEstudio";
import { useFeedback } from "@/components/FeedbackProvider";
import { MenuCategorias } from "@/components/Layout";
import type { MenuAppProps } from "./MenuApp";
import type { ClipPortada } from "./PortadaExtras";
import type { PlanPortada } from "./PortadaMas";
import type { TabLauncher } from "./tipos";
import {
  fetchClipsComunidad, fetchDirectos, fetchEquiposFaceit, fetchInsignias, fetchJugadores, fetchMisInsignias, fetchTorneos,
  iniciarCheckout, openUrl,
  type ClipComunidadItem, type DirectoItem, type EquipoFaceitItem, type InsigniaCatalogItem, type JugadorItem, type TorneoDesktopItem,
} from "./vantsApi";
import "./panelValorant.css";
import "./portada-web.css";

/**
 * Portada de VANTS PC dentro de vants.cc: el mismo componente del launcher (PaginaValorant y sus
 * secciones) con los datos reales de vants-integraciones y la sesión de la web.
 * Los componentes de esta carpeta son copia de VANTS-desktop apps/web/src: mantenerlos iguales.
 */

/** Planes de VANTS PC (mismo listado que el launcher). */
const PLANES_VANTS: PlanPortada[] = [
  {
    id: "pro", nombre: "VANTS PRO", badge: "MÁS POPULAR", sub: "Todo lo competitivo desbloqueado para subir de rango.", color: "#ff0d2e", destacado: true,
    precio: "4,99 € / mes · 39,99 € / año",
    checkout: [{ period: "mo", label: "Mensual · 4,99 €" }, { period: "yr", label: "Anual · 39,99 €" }],
    beneficios: ["Insignia PRO en tu ficha y sello PRO junto a tu nick", "Cola prioritaria en VANTS Ranked", "Inscripciones sin fee en torneos abiertos", "Marcos y tarjetas premium"],
  },
  {
    id: "creator", nombre: "VANTS CREATOR", badge: "CREADORES", sub: "Para quienes muestran la arena: clips, streams y comunidad.", color: "#dce2ec",
    precio: "9,99 € / mes · 79,99 € / año",
    checkout: [{ period: "mo", label: "Mensual · 9,99 €" }, { period: "yr", label: "Anual · 79,99 €" }],
    beneficios: ["Insignia y sello CREATOR", "Canal de clips verificado", "Destacado en la sala de jugadores", "Soporte directo y kit de overlays de marca"],
  },
  {
    id: "pase", nombre: "PASE S4", badge: "TEMPORADA", sub: "Un solo pago para toda la temporada S4 (180 días).", color: "#38bdf8",
    precio: "7,99 € · pago único",
    checkout: [{ period: "one_time", label: "Comprar pase · 7,99 €" }],
    beneficios: ["Insignia PLUS en tu ficha", "Sello PRO junto a tu nick", "Inscripciones sin fee en torneos abiertos"],
  },
  {
    id: "socio", nombre: "SOCIO VANTS", badge: "INVITACIÓN", sub: "El programa de socios de la marca.", color: "#f5c044",
    precio: "Solo por invitación", checkout: null,
    beneficios: ["Insignia PARTNER en tu ficha", "Voto en decisiones del circuito", "Acceso al Discord privado", "Descuentos en la tienda oficial"],
  },
];

/** Pestañas del launcher → páginas de vants.cc. */
const RUTAS: Record<TabLauncher, string> = {
  inicio: "/", valorant: "/", torneos: "/torneos", lfg: "/sala", juegos: "/track", clips: "/clips", directos: "/en-vivo",
  ranking: "/rankeds", tienda: "/tienda", perfil: "/perfil", planes: "/membresias", shield: "/clipper", ia: "/", legal: "/terminos",
};

function haceCuanto(ts: number): string {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (s < 3600) return "hace " + Math.max(1, Math.round(s / 60)) + " min";
  if (s < 86400) return "hace " + Math.round(s / 3600) + " h";
  return "hace " + Math.round(s / 86400) + " d";
}

export function PortadaWeb() {
  const { user, logout } = useAuth();
  const [, navegar] = useLocation();
  const [token, setToken] = useState<string | null>(null);
  const [jugadores, setJugadores] = useState<JugadorItem[]>([]);
  const [insigniasCat, setInsigniasCat] = useState<InsigniaCatalogItem[]>([]);
  const [mias, setMias] = useState<{ pid: string | null; conseguidas: string[] } | null>(null);
  const [directos, setDirectos] = useState<DirectoItem[]>([]);
  const [torneos, setTorneos] = useState<TorneoDesktopItem[]>([]);
  const [equipos, setEquipos] = useState<EquipoFaceitItem[]>([]);
  const [clipsComunidad, setClipsComunidad] = useState<ClipComunidadItem[]>([]);
  const [pagando, setPagando] = useState<string | null>(null);
  const { toast } = useFeedback();
  const [favs, setFavs] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("vants.clips.favs") || "[]"); } catch { return []; } });
  const alternarFav = (id: string) => setFavs((f) => {
    const n = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
    localStorage.setItem("vants.clips.favs", JSON.stringify(n));
    return n;
  });

  // Token de la sesión web (se renueva solo; se vuelve a pedir cada 5 minutos).
  useEffect(() => {
    let vivo = true;
    const pedir = () => void getAuthToken().then((t) => { if (vivo) setToken(t); });
    pedir();
    const id = window.setInterval(pedir, 5 * 60_000);
    return () => { vivo = false; window.clearInterval(id); };
  }, []);

  useEffect(() => {
    let vivo = true;
    void fetchJugadores().then((r) => vivo && setJugadores(r.jugadores));
    void fetchInsignias().then((r) => vivo && setInsigniasCat(r.catalogo));
    void fetchDirectos().then((r) => vivo && setDirectos(r.directos));
    void fetchTorneos().then((r) => vivo && setTorneos(r.torneos));
    void fetchEquiposFaceit().then((r) => vivo && setEquipos(r.equipos));
    void fetchClipsComunidad().then((r) => vivo && setClipsComunidad(r.clips));
    return () => { vivo = false; };
  }, []);

  useEffect(() => {
    if (!token) return;
    let vivo = true;
    void fetchMisInsignias(token).then((r) => vivo && r && setMias({ pid: r.pid, conseguidas: r.conseguidas }));
    return () => { vivo = false; };
  }, [token]);

  const clips = useMemo<ClipPortada[]>(
    () => clipsComunidad.map((c) => {
      const ts = c.creado ? Date.parse(c.creado) : 0;
      return {
        id: "com:" + c.id, title: c.titulo, game: c.juego, author: c.autor || "Competidor VANTS",
        when: ts ? haceCuanto(ts) : "Comunidad", thumb: c.miniatura, badge: (c.plataforma || "").toUpperCase(),
        source: "comunidad", onPlay: () => openUrl(c.url),
      };
    }),
    [clipsComunidad],
  );

  /** Clips de la comunidad con el formato de la vista de Clips del launcher (los subidos se ven aquí mismo). */
  const clipsEstudio = useMemo<ClipEstudio[]>(
    () => clipsComunidad.map((c) => {
      const ts = c.creado ? Date.parse(c.creado) : 0;
      return {
        id: "com:" + c.id, title: c.titulo, game: c.juego, author: c.autor || "Competidor VANTS",
        when: ts ? haceCuanto(ts) : "Comunidad", ts: ts || 0, thumb: c.miniatura, source: "comunidad",
        badge: (c.plataforma || "").toUpperCase(), video: c.plataforma === "subido" ? c.url : null, onPlay: () => openUrl(c.url),
      };
    }).sort((a, b) => b.ts - a.ts),
    [clipsComunidad],
  );

  const ir = (tab: TabLauncher) => {
    if (tab === "ia") abrirAsistente();
    else navegar(RUTAS[tab] || "/");
  };
  const misInsignias = mias?.conseguidas || [];
  const miNick = jugadores.find((j) => j.pid === mias?.pid)?.nick || user?.nickname || "";

  const menu: MenuAppProps = {
    ir, isPc: false, conSesion: true, shieldAlerta: false,
    entrar: () => navegar("/entrar"),
    cerrarSesion: () => void logout(),
  };

  const pagar = async (plan: PlanPortada, period: "mo" | "yr" | "one_time") => {
    if (!token) { navegar("/entrar"); return; }
    setPagando(plan.id + period);
    const r = await iniciarCheckout(token, plan.id, period === "one_time" ? undefined : period);
    setPagando(null);
    if (r.ok && r.url) window.location.assign(r.url);
    else navegar("/membresias");
  };

  return (
    <section className="wrap py-6 md:py-8 vp-web" data-testid="home-portada-launcher">
      <PaginaValorant
        token={token}
        jugadores={jugadores}
        miNick={miNick}
        foto={user?.picture ?? null}
        insignias={misInsignias.length}
        insigniasCat={insigniasCat}
        misInsignias={misInsignias}
        jugar={null}
        entrar={() => navegar("/entrar")}
        directos={directos}
        verDirecto={(d) => openUrl(d.url)}
        torneos={torneos}
        clips={clips}
        espacioClipsMb={0}
        vistaClips={(filtro) => (
          <ClipsEstudio
            locales={[]}
            comunidad={clipsEstudio}
            tamanos={{}}
            favs={favs}
            onFav={alternarFav}
            nube={{}}
            onSubir={() => undefined}
            onToast={(m) => toast({ kind: "info", title: m })}
            filtro={filtro}
          />
        )}
        ir={(t) => ir(t)}
        equipos={equipos}
        planes={PLANES_VANTS}
        pagar={(p, per) => void pagar(p, per)}
        pagando={pagando}
        abrirIA={() => abrirAsistente()}
        menu={menu}
        extraNav={<span className="vp-menu-web"><MenuCategorias /></span>}
        soloExtraNav
      />
    </section>
  );
}
