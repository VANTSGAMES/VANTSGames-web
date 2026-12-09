import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useApi } from "@/lib/useApi";
import { useAuth } from "@/lib/auth";

/** Primeros pasos del jugador (usado por /guia y por el aviso tras registrarse). */
type Paso = { t: string; d: string; href: string; cta: string; hecho?: boolean };

export function usePasosGuia(): { pasos: Paso[]; hechos: number; cargando: boolean } {
  const { status } = useAuth();
  const sesion = status === "autenticado";
  const perfil = useApi<{ nickname: string | null; vinculos?: { plataforma: string }[] }>(sesion ? "/api/account/perfil" : null, { auth: true });
  const equipos = useApi<{ equipos: unknown[] }>(sesion ? "/int/mis-equipos" : null, { auth: true });
  const pasos: Paso[] = [
    { t: "Crea tu cuenta", d: "Entra con Google en segundos. Tu cuenta guarda perfil, equipo, clips y progreso.", href: "/perfil", cta: "Crear cuenta", hecho: sesion },
    { t: "Elige tu nombre público", d: "Es el nick que verán rivales y equipos en la sala, el ranking y los torneos.", href: "/perfil", cta: "Configurar perfil", hecho: sesion && !!perfil.data?.nickname },
    { t: "Vincula tus cuentas", d: "Conecta FACEIT, Riot, Discord o Twitch para que tus estadísticas y directos cuenten.", href: "/perfil/cuentas", cta: "Vincular cuentas", hecho: sesion && (perfil.data?.vinculos?.length ?? 0) > 0 },
    { t: "Arma o únete a un equipo", d: "Crea tu equipo e invita con un código, o busca equipo en el LFG de la comunidad.", href: "/equipos", cta: "Ir a equipos", hecho: sesion && (equipos.data?.equipos?.length ?? 0) > 0 },
    { t: "Inscríbete en un torneo", d: "Revisa formato, cupos y premio, e inscribe a tu equipo antes de que se llenen.", href: "/torneos", cta: "Ver torneos" },
    { t: "Sube de rango", d: "Cada torneo, misión y logro te da XP. Ocho rangos, de Recluta a Leyenda VANTS.", href: "/rankeds", cta: "Ver rangos" },
    { t: "Lleva VANTS contigo", d: "VANTS PC con Clipper para grabar tus jugadas y la app para Android.", href: "/clipper", cta: "Descargar VANTS PC" },
  ];
  return { pasos, hechos: pasos.filter((p) => p.hecho).length, cargando: sesion && (perfil.isLoading || equipos.isLoading) };
}


const CLAVE = "vants-guia-oculta";

/** Aviso fijo tras registrarse: lleva a la guía hasta completar lo básico o cerrarlo. */
export function GuiaAviso() {
  const { status } = useAuth();
  const [loc] = useLocation();
  const [oculto, setOculto] = useState(() => { try { return localStorage.getItem(CLAVE) === "1"; } catch { return false; } });
  const { pasos, hechos, cargando } = usePasosGuia();
  if (status !== "autenticado" || oculto || cargando || loc === "/guia" || hechos >= 4) return null;
  const cerrar = () => { setOculto(true); try { localStorage.setItem(CLAVE, "1"); } catch { /* sin almacenamiento */ } };
  return (
    <div className="wrap pt-4" data-testid="guia-aviso">
      <div className="panel flex flex-wrap items-center gap-3 px-4 py-3" style={{ borderColor: "rgba(255,31,61,0.35)" }}>
        <span className="tag tag-rojo">Guía del jugador</span>
        <span className="small flex-1 min-w-[12rem]">Bienvenido a VANTS: llevas <b className="num">{hechos}/{pasos.length}</b> pasos para empezar a competir.</span>
        <Link href="/guia" className="btn btn-sm btn-rojo">Continuar guía</Link>
        <button type="button" className="btn btn-sm btn-ghost" onClick={cerrar} aria-label="Ocultar la guía">Ocultar</button>
      </div>
    </div>
  );
}
