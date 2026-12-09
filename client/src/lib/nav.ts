export interface NavLink { label: string; to: string; hint?: string; privado?: boolean }
export interface NavGroup { label: string; base: string; links: NavLink[] }

/**
 * Navegación superior estilo circuito (v5): EXPLORAR, JUGAR (desplegable),
 * SOCIAL, RANKING, MIEMBROS y PATROCINANTES.
 * Las rutas privadas (Torneos, Clips, Planes, Tienda) llevan `privado: true`
 * y solo se muestran con la sesión iniciada.
 */
export const NAV: NavGroup[] = [
  { label: "Explorar", base: "/", links: [] },
  {
    label: "Jugar",
    base: "/torneos",
    links: [
      { label: "Torneos", to: "/torneos", hint: "Bracket en vivo", privado: true },
      { label: "Rangos", to: "/rankeds", hint: "Escalera por XP" },
      { label: "Equipos", to: "/equipos", hint: "Plantillas del circuito" },
      { label: "VANTS PC", to: "/clipper", hint: "PC, Clipper y Android" },
      { label: "Track", to: "/track", hint: "Stats de 5 juegos" },
    ],
  },
  {
    label: "Social",
    base: "/comunidad",
    links: [
      { label: "Comunidad", to: "/comunidad", hint: "Directos y actividad" },
      { label: "Clips", to: "/clips", hint: "Jugadas y biblioteca", privado: true },
      { label: "Buscar equipo", to: "/comunidad/lfg", hint: "Encuentra compañeros" },
    ],
  },
  { label: "Ranking", base: "/rankeds", links: [] },
  { label: "Miembros", base: "/sala", links: [] },
  { label: "Patrocinantes", base: "/patrocinadores", links: [] },
];

/** Barra simple para visitantes sin sesión (las rutas privadas piden iniciar sesión al entrar). */
export const NAV_INVITADO: NavLink[] = [
  { label: "Torneos", to: "/torneos" },
  { label: "Rankeds", to: "/rankeds" },
  { label: "Tienda", to: "/tienda" },
  { label: "Servicios", to: "/servicios" },
  { label: "Patrocinantes", to: "/patrocinadores" },
];

export const PERFIL_LINKS: NavLink[] = [
  { label: "Mi perfil", to: "/perfil" },
  { label: "Estadísticas", to: "/track/mis-estadisticas" },
  { label: "Planes", to: "/perfil/membresia" },
  { label: "Créditos", to: "/perfil/creditos" },
  { label: "Insignias y logros", to: "/perfil/logros" },
];
