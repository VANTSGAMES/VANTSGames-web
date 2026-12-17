import { useEffect } from "react";
import { useLocation } from "wouter";
import { buildBreadcrumbJsonLd } from "./competitive";

/** Títulos y descripciones por ruta. En Cloudflare el Worker inyecta los mismos metadatos en el HTML inicial. */
export const SEO: [RegExp, string, string][] = [
  [/^\/$/, "VANTS GAMES — Torneos, Rankings y Esports en LATAM", "Compite en 7 videojuegos con VANTS GAMES: torneos con bracket, rankings verificados de FACEIT y Riot, clips y comunidad esports en Venezuela y LATAM."],
  [/^\/torneos\/competir/, "Competir — VANTS GAMES", "Inscribe a tu equipo en torneos abiertos de los siete juegos del circuito VANTS y compite por premios."],
  [/^\/torneos\/crear/, "Crear mi torneo — VANTS GAMES", "Organiza tu propio torneo de comunidad con bracket y gestión en servidor dentro del circuito VANTS."],
  [/^\/torneos/, "Torneos — VANTS GAMES", "Explora torneos próximos, en curso y archivados de los siete videojuegos competitivos del circuito VANTS."],
  [/^\/arena-3d/, "Arena 3D — VANTS GAMES", "Explora el trofeo oficial de la Temporada 4 en un visor 3D interactivo con vista explotada y acabados PBR."],
  [/^\/agenda/, "Agenda en vivo — VANTS GAMES", "Consulta partidos en directo y próximos enfrentamientos del circuito competitivo VANTS GAMES."],
  [/^\/resultados/, "Resultados — VANTS GAMES", "Revisa los últimos resultados oficiales registrados en los torneos de VANTS GAMES."],
  [/^\/bracket/, "Bracket principal — VANTS GAMES", "Sigue el cuadro interactivo y avance de rondas del torneo principal en curso."],
  [/^\/sala/, "Sala de jugadores — VANTS GAMES", "Descubre jugadores del circuito VANTS y cuentas competitivas registradas con estadísticas reales."],
  [/^\/equipos/, "Equipos — VANTS GAMES", "Equipos del circuito VANTS por videojuego con su plantilla, historial y resultados."],
  [/^\/equipo-vants/, "Equipo VANTS — VANTS GAMES", "Conoce al roster oficial de VANTS GAMES y sus jugadores competitivos."],
  [/^\/ranking/, "Ranking global — VANTS GAMES", "Clasificación en vivo de jugadores VANTS por ELO de FACEIT, K/D, winrate y XP de plataforma."],
  [/^\/rankeds/, "Rangos VANTS — VANTS GAMES", "Ocho rangos por XP, de Recluta a Leyenda VANTS, con emblemas 3D."],
  [/^\/riot/, "Conecta tu cuenta de Riot — VANTS GAMES", "Vincula tu cuenta de Riot con VANTS para ver tus estadísticas reales de VALORANT. Opcional, gratis y con aviso de privacidad."],
  [/^\/patrocinadores/, "Patrocinadores — VANTS GAMES", "Patrocina la escena competitiva de VANTS: torneos, directos y apps propias."],
  [/^\/servicios/, "Servicios web — VANTS GAMES", "Creación de páginas web, soporte y optimización para tu negocio, con asistente 24/7 sincronizado con Discord y WhatsApp."],
  [/^\/guia/, "Guía del jugador — VANTS GAMES", "Primeros pasos en VANTS: cuenta, perfil, cuentas vinculadas, equipo y torneos."],
  [/^\/juegos\//, "Juegos — VANTS GAMES", "Torneos, ranking y clips de cada juego del circuito VANTS."],
  [/^\/ranked/, "VANTS Ranked — VANTS GAMES", "Competición por rango propio de VANTS para VALORANT y Counter-Strike 2."],
  [/^\/clips/, "Clips — VANTS GAMES", "Las mejores jugadas destacadas y recientes de la comunidad VANTS por videojuego."],
  [/^\/en-vivo/, "Twitch y Kick en vivo — VANTS GAMES", "Canales registrados de la comunidad VANTS emitiendo en directo en Twitch y Kick."],
  [/^\/comunidad\/lfg/, "Buscador de Equipo y Scrims (LFG / LFT) — VANTS GAMES", "Encuentra equipo, recluta jugadores o pacta scrims en los 11 videojuegos del circuito VANTS con expiración automática a 7 días."],
  [/^\/comunidad\/foro/, "Muro y Foro por Juego — VANTS GAMES", "Publicaciones cortas de la comunidad VANTS con etiquetas de Discusión, Guía / Lineup, Highlight, Torneo y Debate, reacciones GG/Fuego y comentarios."],
  [/^\/comunidad\/misiones/, "Retos y Misiones Semanales — VANTS GAMES", "Completa misiones semanales de clips, torneos, perfil y comunidad para sumar XP de Temporada 4 y entrar al Top de contribuidores."],
  [/^\/comunidad\/votaciones/, "Encuestas Oficiales y Pick'em — VANTS GAMES", "Vota por el próximo torneo comunitario, elige el Clip de la Semana o MVP y compite en el Pick'em oficial de finales con ranking de aciertos."],
  [/^\/comunidad/, "Comunidad — VANTS GAMES", "Directos de Twitch y Kick, torneos y creadores oficiales de VANTS GAMES."],
  [/^\/membresias/, "Membresías — VANTS GAMES", "Compara planes VANTS PRO, VANTS CREATOR y Pase de temporada S4 para competir sin límites."],
  [/^\/insignias/, "Insignias — VANTS GAMES", "Catálogo completo de insignias 3D verificadas y los 1000 logros competitivos de VANTS."],
  [/^\/tienda/, "Tienda oficial — VANTS GAMES", "Ropa, jerseys y accesorios oficiales de la marca VANTS GAMES."],
  [/^\/track\/valorant/, "VALORANT — VANTS Track", "Clasificación, rangos verificados y clips de VALORANT en VANTS Track."],
  [/^\/track\/cs2/, "Counter-Strike 2 — VANTS Track", "Clasificación, ELO de FACEIT y clips de Counter-Strike 2 en VANTS Track."],
  [/^\/track\/fortnite/, "Fortnite — VANTS Track", "Clasificación, estadísticas de Epic y clips de Fortnite en VANTS Track."],
  [/^\/track\//, "Tracker por juego — VANTS Track", "Clasificación, clips y estadísticas de cada juego del circuito VANTS."],
  [/^\/track/, "VANTS Track — Estadísticas de tus partidas", "Estadísticas y análisis de tus partidas reales en los juegos del circuito VANTS."],
  [/^\/entrar/, "Entrar — VANTS GAMES", "Inicia sesión en VANTS GAMES para competir en torneos, rankeds y la comunidad."],
  [/^\/registro/, "Crear cuenta — VANTS GAMES", "Crea tu cuenta gratis en VANTS GAMES y empieza a competir."],
  [/^\/recuperar/, "Recuperar contraseña — VANTS GAMES", "Recupera el acceso a tu cuenta de VANTS GAMES."],
  [/^\/apps/, "Apps de VANTS — VANTS GAMES", "Descarga VANTS PC y las apps oficiales de VANTS GAMES."],
  [/^\/clipper/, "VANTS PC — VANTS GAMES", "Descarga VANTS PC con Clipper incluido para Windows y la app oficial de VANTS para Android."],
  [/^\/resumen/, "Resumen — VANTS GAMES", "Tu rango VANTS, tus estadísticas de VALORANT, tu rendimiento y tu actividad reciente en el circuito."],
  [/^\/clasificacion/, "Clasificación — VANTS GAMES", "Clasificación de jugadores y equipos del circuito VANTS, con rangos, XP e insignias."],
  [/^\/mi-equipo\/plantilla/, "Plantilla del equipo — VANTS GAMES", "Gestiona la plantilla de tu equipo: miembros, roles e invitaciones con código."],
  [/^\/mi-equipo/, "Mi equipo — VANTS GAMES", "Tu equipo en VANTS: plantilla, partidas oficiales y resultados. Créalo o únete con un código de invitación."],
  [/^\/copas/, "Copas comunitarias — VANTS GAMES", "Copas organizadas por los propios jugadores de VANTS, con inscripciones, resultados y tabla de puntos."],
  [/^\/inventario/, "Inventario y recompensas — VANTS GAMES", "Tus insignias, créditos, bono diario y recompensas de torneos en VANTS GAMES."],
  [/^\/transacciones/, "Historial de compras — VANTS GAMES", "Tus pagos de planes, el pase de temporada y los movimientos de créditos de tu cuenta VANTS."],
  [/^\/recargar/, "Recarga y tienda — VANTS GAMES", "Recarga créditos VANTS y canjéalos por días de pase de temporada y recompensas."],
  [/^\/soporte/, "Soporte al jugador — VANTS GAMES", "Ayuda para jugadores de VANTS: preguntas frecuentes, asistente de IA y contacto con el staff en Discord."],
  [/^\/perfil/, "Mi perfil — VANTS GAMES", "Tu cuenta de VANTS GAMES: perfil, cuentas vinculadas, planes y logros."],
  [/^\/creadores/, "Creadores — VANTS GAMES", "Creadores de contenido de la comunidad VANTS en Twitch y Kick."],
  [/^\/logros/, "Insignias y logros — VANTS GAMES", "Tus insignias y logros del circuito VANTS."],
  [/^\/progreso/, "Mi progreso — VANTS GAMES", "Tu XP, rango y progreso de temporada en VANTS."],
  [/^\/ligas/, "Ligas — VANTS GAMES", "Ligas del circuito competitivo VANTS."],
  [/^\/nube/, "VANTS Cloud — VANTS GAMES", "Tus preferencias competitivas y notas sincronizadas en VANTS Cloud."],
  [/^\/control/, "VANTS Control — VANTS GAMES", "Panel de control de VANTS GAMES."],
  [/^\/privacidad/, "Política de privacidad — VANTS GAMES", "Qué datos trata VANTS GAMES y qué derechos tienes sobre tu cuenta."],
  [/^\/terminos/, "Términos de servicio — VANTS GAMES", "Reglas de uso y participación en la plataforma VANTS GAMES."],
  [/^\/eula/, "Licencia de software (EULA) — VANTS GAMES", "Acuerdo de licencia de usuario final para VANTS PC, VANTS Clipper, VANTS Android y VANTS Shield."],
];

function setMeta(selector: string, attr: string, value: string) {
  document.querySelector(selector)?.setAttribute(attr, value);
}

export function useSeo() {
  const [path] = useLocation();
  useEffect(() => {
    const hit = SEO.find(([re]) => re.test(path));
    const title = hit ? hit[1] : "VANTS GAMES — Esports & Torneos";
    const desc = hit
      ? hit[2]
      : "Plataforma competitiva de esports en Venezuela y Latinoamérica para 7 videojuegos.";
    const base = String(import.meta.env.VITE_SITE_URL || window.location.origin).replace(/\/$/, "");
    const canonical = base + (path.startsWith("/") ? path : "/" + path);

    document.title = title;
    setMeta('meta[name="description"]', "content", desc);
    setMeta('meta[property="og:title"]', "content", title);
    setMeta('meta[property="og:description"]', "content", desc);
    setMeta('meta[property="og:url"]', "content", canonical);
    setMeta('meta[name="twitter:title"]', "content", title);
    setMeta('meta[name="twitter:description"]', "content", desc);
    setMeta('link[rel="canonical"]', "href", canonical);

    const ldId = "vants-route-ld";
    let script = document.getElementById(ldId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = ldId;
      script.type = "application/ld+json";
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(buildBreadcrumbJsonLd(path, title, base));
  }, [path]);
}
