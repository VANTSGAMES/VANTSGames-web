/**
 * Estado de la sincronización de VantsTracker (rango de VALORANT desde los roles
 * del Discord de VANTS) para el panel de VANTS Control.
 * Datos de GET /int/valorant/estado (público, sin secretos).
 */
export type EstadoValotracker = {
  cada_min?: number;
  ultima: {
    at: string;
    ok: boolean;
    error: string | null;
    miembros: number | null;
    con_rango: number | null;
    ultimo_ok: string | null;
  } | null;
};

export type AvisoValotracker = { nivel: "ok" | "aviso" | "error"; titulo: string; detalle: string };

/** Qué significa cada error del Worker y qué hacer. */
export function explicarErrorValotracker(error: string | null | undefined): string {
  const e = String(error || "");
  if (e === "discord_401") return "Discord rechaza el token del bot. Genera uno nuevo en el Developer Portal y guárdalo como DISCORD_BOT_TOKEN en el Worker vants-integraciones.";
  if (e === "discord_403") return "El bot no tiene permiso en el servidor. Revisa que siga dentro de VANTS y que tenga activado Server Members Intent.";
  if (e === "discord_429") return "Discord está limitando las peticiones. Se reintenta solo en la próxima sincronización.";
  if (e === "falta_DISCORD_BOT_TOKEN") return "El Worker no tiene DISCORD_BOT_TOKEN configurado.";
  if (e === "sin_roles_de_rango") return "No se reconoce ningún rol de rango. Puede que VantsTracker haya renombrado sus roles.";
  if (e.startsWith("discord_5")) return "Discord no responde. Se reintenta solo en la próxima sincronización.";
  return e ? "Error inesperado: " + e : "Error desconocido.";
}

/**
 * Resume el estado: error si la última sincronización falló, aviso si hace
 * demasiado que no hay una buena (3 ciclos), ok en otro caso.
 */
export function avisoValotracker(d: EstadoValotracker | null | undefined, ahora: number = Date.now()): AvisoValotracker {
  const u = d?.ultima;
  if (!u) return { nivel: "aviso", titulo: "Sin datos todavía", detalle: "Aún no se ha ejecutado ninguna sincronización." };
  if (!u.ok) {
    const desde = u.ultimo_ok ? " Última buena: " + new Date(u.ultimo_ok).toLocaleString("es") + "." : "";
    return { nivel: "error", titulo: "La sincronización falla", detalle: explicarErrorValotracker(u.error) + desde };
  }
  const ciclo = (d?.cada_min || 10) * 60_000;
  if (u.ultimo_ok && ahora - Date.parse(u.ultimo_ok) > ciclo * 3) {
    return { nivel: "aviso", titulo: "Sincronización atrasada", detalle: "Hace más de " + Math.round((ciclo * 3) / 60_000) + " minutos que no se actualiza. Revisa el cron del Worker." };
  }
  return { nivel: "ok", titulo: "Funcionando", detalle: `${u.con_rango ?? 0} de ${u.miembros ?? 0} miembros con rango.` };
}
