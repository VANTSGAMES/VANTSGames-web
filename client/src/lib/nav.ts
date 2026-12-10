export interface NavLink { label: string; to: string; hint?: string; privado?: boolean }
export interface NavGroup { label: string; base: string; links: NavLink[] }

/**
 * Navegación superior con sesión (panel VANTS): Inicio, Torneos, Estadísticas, Clips, Comunidad,
 * Marketplace, Soporte y VANTS Pro. Los grupos con `links` se abren como desplegable.
 * Las rutas privadas (Torneos, Clips, Planes, Tienda) llevan `privado: true` en los desplegables.
 */
export const NAV: NavGroup[] = [
  { label: "Inicio", base: "/", links: [] },
  {
    label: "Torneos",
    base: "/torneos",
    links: [
      { label: "Torneos", to: "/torneos", hint: "Bracket en vivo", privado: true },
      { label: "Crear torneo", to: "/torneos/crear", hint: "Organiza y transmite", privado: true },
      { label: "Agenda", to: "/agenda", hint: "Partidos en directo y próximos" },
      { label: "Resultados", to: "/resultados", hint: "Últimos resultados oficiales" },
      { label: "Rangos", to: "/rankeds", hint: "Escalera por XP" },
      { label: "Equipos", to: "/equipos", hint: "Plantillas del circuito" },
    ],
  },
  {
    label: "Estadísticas",
    base: "/track",
    links: [
      { label: "Mis estadísticas", to: "/track/mis-estadisticas", hint: "Tus partidas reales" },
      { label: "VANTS Track", to: "/track", hint: "Stats de 5 juegos" },
      { label: "Ranking", to: "/ranking", hint: "ELO, K/D y XP" },
      { label: "Miembros", to: "/sala", hint: "Jugadores del circuito" },
    ],
  },
  {
    label: "Clips",
    base: "/clips",
    links: [
      { label: "Clips", to: "/clips", hint: "Jugadas y biblioteca", privado: true },
      { label: "VANTS PC", to: "/clipper", hint: "PC, Clipper y Android" },
    ],
  },
  {
    label: "Comunidad",
    base: "/comunidad",
    links: [
      { label: "Comunidad", to: "/comunidad", hint: "Directos y actividad" },
      { label: "Buscar equipo", to: "/comunidad/lfg", hint: "Encuentra compañeros" },
      { label: "Eventos", to: "/comunidad/eventos", hint: "Showmatches y RSVP" },
      { label: "Noticias", to: "/noticias", hint: "Anuncios oficiales" },
      { label: "Patrocinantes", to: "/patrocinadores", hint: "Marcas del circuito" },
    ],
  },
  { label: "Marketplace", base: "/tienda", links: [] },
  { label: "Soporte", base: "/perfil/soporte", links: [] },
  { label: "VANTS Pro", base: "/membresias", links: [] },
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
