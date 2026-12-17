import { useEffect } from "react";
import { useLocation } from "wouter";
import { buildBreadcrumbJsonLd } from "./competitive";

/** Títulos y descripciones por ruta. En Cloudflare el Worker inyecta los mismos metadatos en el HTML inicial. */
export const SEO: [RegExp, string, string][] = [
  [/^\/$/, "VANTS GAMES — Torneos, Rankings y Esports en LATAM", "Compite en 7 videojuegos con VANTS GAMES: torneos con bracket, rankings verificados de FACEIT y Riot, clips y comunidad esports en Venezuela y LATAM."],
  [/^\/torneos\/competir/, "Competir — VANTS GAMES", "Inscribe a tu equipo en torneos abiertos de los siete juegos del circuito VANTS y compite por premios."],
  [/^\/torneos\/crear/, "Crear mi torneo — VANTS GAMES", "Organiza tu propio torneo de comunidad con bracket y gestión en servidor dentro del circuito VANTS."],
  [/^\/torneos/, "Torneos — VANTS GAMES", "Explora torneos próximos, en curso y archivados de los siete videojuegos competitivos del circuito VANTS."],
  [/^\/agenda/, "Agenda en vivo — VANTS GAMES", "Consulta partidos en directo y próximos enfrentamientos del circuito competitivo VANTS GAMES."],
  [/^\/resultados/, "Resultados — VANTS GAMES", "Revisa los últimos resultados oficiales registrados en los torneos de VANTS GAMES."],
  [/^\/bracket/, "Bracket principal — VANTS GAMES", "Sigue el cuadro interactivo y avance de rondas del torneo principal en curso."],
  [/^\/riot/, "Conecta tu cuenta de Riot — VANTS GAMES", "Vincula tu cuenta de Riot con VANTS para ver tus estadísticas reales de VALORANT. Opcional, gratis y con aviso de privacidad."],
  [/^\/marcas/, "Marcas y patrocinio — VANTS GAMES", "Patrocina torneos de esports, activa tu marca en directos y llega a jugadores, equipos y creadores de Venezuela y Latinoamérica con VANTS GAMES."],
  [/^\/juegos\//, "Juegos — VANTS GAMES", "Torneos, ranking y clips de cada juego del circuito VANTS."],
  [/^\/clips/, "Clips — VANTS GAMES", "Las mejores jugadas destacadas y recientes de la comunidad VANTS por videojuego."],
  [/^\/en-vivo/, "Twitch y Kick en vivo — VANTS GAMES", "Canales registrados de la comunidad VANTS emitiendo en directo en Twitch y Kick."],
  [/^\/comunidad/, "Comunidad — VANTS GAMES", "Directos de Twitch y Kick, torneos y creadores oficiales de VANTS GAMES."],
  [/^\/membresias/, "Membresías — VANTS GAMES", "Compara planes VANTS PRO, VANTS CREATOR y Pase de temporada S4 para competir sin límites."],
  [/^\/track\/valorant/, "VALORANT — VANTS Track", "Clasificación, rangos verificados y clips de VALORANT en VANTS Track."],
  [/^\/track\/cs2/, "Counter-Strike 2 — VANTS Track", "Clasificación, ELO de FACEIT y clips de Counter-Strike 2 en VANTS Track."],
  [/^\/track\/fortnite/, "Fortnite — VANTS Track", "Clasificación, estadísticas de Epic y clips de Fortnite en VANTS Track."],
  [/^\/track\//, "Tracker por juego — VANTS Track", "Clasificación, clips y estadísticas de cada juego del circuito VANTS."],
  [/^\/entrar/, "Entrar — VANTS GAMES", "Inicia sesión en VANTS GAMES para competir en torneos, rankeds y la comunidad."],
  [/^\/registro/, "Crear cuenta — VANTS GAMES", "Crea tu cuenta gratis en VANTS GAMES y empieza a competir."],
  [/^\/recuperar/, "Recuperar contraseña — VANTS GAMES", "Recupera el acceso a tu cuenta de VANTS GAMES."],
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
  [/^\/ligas/, "Ligas — VANTS GAMES", "Ligas del circuito competitivo VANTS."],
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
