export interface NavLink { label: string; to: string; hint?: string; privado?: boolean; keywords?: string[] }
export interface NavGroup { label: string; base: string; links: NavLink[] }

/**
 * Navegación principal (100% vistas nuevas de diciembre, sin páginas antiguas).
 * Las rutas privadas (Torneos, Clips, Planes) llevan `privado: true`.
 */
export const NAV: NavGroup[] = [
  { label: "Inicio", base: "/", links: [] },
  {
    label: "Torneos",
    base: "/torneos",
    links: [
      { label: "Torneos", to: "/torneos", hint: "Bracket en vivo", privado: true },
      { label: "Ligas", to: "/ligas", hint: "Divisiones y tabla", privado: true },
      { label: "Copas comunitarias", to: "/copas", hint: "Copas abiertas" },
      { label: "Agenda", to: "/agenda", hint: "Partidos en directo y próximos" },
      { label: "Mis eventos", to: "/mi-calendario", hint: "Inscripciones y calendario" },
      { label: "Mi equipo", to: "/mi-equipo", hint: "Plantilla y partidos" },
    ],
  },
  {
    label: "Estadísticas",
    base: "/resumen",
    links: [
      { label: "Resumen general", to: "/resumen", hint: "Tus estadísticas reales" },
      { label: "Historial de partidas", to: "/perfil/partidas", hint: "Tus últimas partidas" },
      { label: "Clasificación y logros", to: "/clasificacion", hint: "Top global, insignias y logros" },
    ],
  },
  {
    label: "Clips",
    base: "/clips",
    links: [
      { label: "Clips", to: "/clips", hint: "Jugadas y biblioteca", privado: true },
    ],
  },
  {
    label: "Comunidad",
    base: "/comunidad",
    links: [
      { label: "Comunidad", to: "/comunidad", hint: "Directos y actividad" },
      { label: "En vivo", to: "/en-vivo", hint: "Directos del circuito" },
    ],
  },
  { label: "Recargar", base: "/recargar", links: [] },
  { label: "Soporte", base: "/soporte", links: [] },
  { label: "VANTS Pro", base: "/membresias", links: [] },
];

/** Barra superior organizada con sesión: acceso directo en 1 clic a cada interfaz nueva. */
export const NAV_SUPERIOR: NavLink[] = [
  { label: "Inicio", to: "/" },
  { label: "Torneos", to: "/torneos", privado: true },
  { label: "Ligas", to: "/ligas", privado: true },
  { label: "Copas", to: "/copas" },
  { label: "Estadísticas", to: "/resumen" },
  { label: "Equipo", to: "/mi-equipo", privado: true },
  { label: "En vivo", to: "/en-vivo" },
  { label: "Recargar", to: "/recargar", privado: true },
];

/** Barra superior para visitantes sin sesión: solo destinos públicos nuevos. */
export const NAV_INVITADO: NavLink[] = [
  { label: "Copas", to: "/copas", hint: "Copas comunitarias abiertas" },
  { label: "Estadísticas", to: "/resumen", hint: "Resumen y estadísticas" },
  { label: "Clasificación", to: "/clasificacion", hint: "Tabla global, insignias y logros" },
  { label: "En vivo", to: "/en-vivo", hint: "Directos oficiales del circuito" },
  { label: "Soporte", to: "/soporte", hint: "Ayuda y tickets 24/7" },
];

/** Menú desplegable de la cuenta (solo vistas nuevas, cero páginas viejas). */
export const PERFIL_LINKS: NavLink[] = [
  { label: "Mi perfil", to: "/perfil" },
  { label: "Resumen", to: "/resumen" },
  { label: "Partidas", to: "/perfil/partidas" },
  { label: "Clasificación y logros", to: "/clasificacion" },
  { label: "Inventario", to: "/inventario" },
  { label: "Recargar", to: "/recargar" },
  { label: "Configuración", to: "/perfil/ajustes" },
  { label: "Soporte", to: "/soporte" },
];

export interface SearchRoute extends NavLink {
  group: string;
}

/** Catálogo completo de rutas nuevas de diciembre. */
export const SITE_SEARCH_LINKS: SearchRoute[] = [
  { label: "Inicio", to: "/", hint: "Portada principal de VANTS", group: "Inicio", keywords: ["home", "portada"] },
  { label: "Resumen general", to: "/resumen", hint: "Tu actividad y rango", group: "Inicio", keywords: ["overview", "resumen", "estadisticas"] },
  { label: "Torneos", to: "/torneos", hint: "Torneos activos y brackets", group: "Competir", privado: true, keywords: ["brackets", "competir"] },
  { label: "Ligas", to: "/ligas", hint: "Divisiones y clasificación de liga", group: "Competir", privado: true, keywords: ["division", "temporada"] },
  { label: "Copas comunitarias", to: "/copas", hint: "Copas abiertas de la comunidad", group: "Competir", keywords: ["cups", "copas"] },
  { label: "Agenda", to: "/agenda", hint: "Próximos partidos y horarios", group: "Competir", privado: true, keywords: ["partidos", "calendario"] },
  { label: "Mis eventos", to: "/mi-calendario", hint: "Tus inscripciones y calendario", group: "Competir", privado: true, keywords: ["calendario", "inscripciones"] },
  { label: "Crear torneo", to: "/torneos/crear", hint: "Organiza tu propio torneo", group: "Competir", privado: true, keywords: ["organizar"] },
  { label: "Historial de partidas", to: "/perfil/partidas", hint: "Tus partidas de VALORANT", group: "Estadísticas", privado: true, keywords: ["match history", "riot", "valorant"] },
  { label: "Clasificación y logros", to: "/clasificacion", hint: "Tabla general, insignias y logros", group: "Estadísticas", keywords: ["leaderboards", "medallas", "logros"] },
  { label: "Mi equipo", to: "/mi-equipo", hint: "Estadísticas y partidos de tu equipo", group: "Equipo", privado: true, keywords: ["roster", "squad", "equipos"] },
  { label: "Gestión de plantilla", to: "/mi-equipo/plantilla", hint: "Administra titulares y suplentes", group: "Equipo", privado: true, keywords: ["plantilla", "jugadores", "roles"] },
  { label: "En vivo", to: "/en-vivo", hint: "Streams activos en Twitch y Kick", group: "Comunidad", keywords: ["directos", "streams", "twitch", "kick"] },
  { label: "Comunidad", to: "/comunidad", hint: "Directos y actividad social", group: "Comunidad", keywords: ["social", "discord"] },
  { label: "Clips", to: "/clips", hint: "Jugadas y biblioteca privada", group: "Comunidad", privado: true, keywords: ["videos", "highlights"] },
  { label: "Recargar", to: "/recargar", hint: "Recarga saldo y canjea códigos", group: "Recargar", privado: true, keywords: ["creditos", "codigos", "canjear"] },
  { label: "Inventario", to: "/inventario", hint: "Tus recompensas y artículos", group: "Recargar", privado: true, keywords: ["items", "recompensas"] },
  { label: "Historial de compras", to: "/transacciones", hint: "Pagos y comprobantes", group: "Recargar", privado: true, keywords: ["pagos", "compras", "facturas"] },
  { label: "VANTS PRO", to: "/membresias", hint: "Planes PRO, Creator y Pase S4", group: "Recargar", privado: true, keywords: ["planes", "pase", "membresia"] },
  { label: "Soporte", to: "/soporte", hint: "Ayuda y tickets con el staff", group: "Ayuda", keywords: ["ayuda", "ticket", "contacto"] },
  { label: "Conectar con Riot", to: "/riot", hint: "Vincula tu cuenta oficial de Riot Games", group: "Ayuda", keywords: ["valorant", "rso", "vincular"] },
];
