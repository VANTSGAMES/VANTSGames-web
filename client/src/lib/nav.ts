export interface NavLink { label: string; to: string; hint?: string; privado?: boolean }
export interface NavGroup { label: string; base: string; links: NavLink[] }

/**
 * Navegación superior pública: enlaces directos (Inicio, Ranked, Equipos, Sala, Comunidad) sin desplegables.
 * Planes, Tienda, Torneos y los Clips privados de cada jugador solo se muestran al iniciar sesión.
 */
export const NAV: NavGroup[] = [
  { label: "Ranked", base: "/ranked", links: [] },
  { label: "Equipos", base: "/equipos", links: [] },
  { label: "Sala", base: "/sala", links: [] },
  { label: "Comunidad", base: "/comunidad", links: [] },
  { label: "Apps", base: "/apps", links: [] },
];

export const PERFIL_LINKS: NavLink[] = [
  { label: "Mi perfil", to: "/perfil" },
  { label: "Estadísticas", to: "/perfil/estadisticas" },
  { label: "Planes", to: "/perfil/membresia" },
  { label: "Créditos", to: "/perfil/creditos" },
  { label: "Insignias y logros", to: "/perfil/logros" },
];
