/**
 * Motor dual del Asistente IA de VANTS GAMES:
 *  1) Firebase AI Logic (`firebase/ai` con `GoogleAIBackend` protegido automáticamente
 *     por Firebase App Check + reCAPTCHA Enterprise en https://vants.cc).
 *  2) Respaldo transparente vía Cloudflare Worker (`POST /api/ai/asistente`, que valida
 *     `X-Firebase-AppCheck` y usa Gemini en servidor).
 *  3) Guía interactiva local si ambos servicios no responden temporalmente.
 */

export interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  source?: "firebase_ai_logic" | "cloudflare_gemini" | "guia_local";
  appCheckProtected?: boolean;
}

export interface AssistantReply {
  reply: string;
  source: "firebase_ai_logic" | "cloudflare_gemini" | "guia_local";
  model?: string;
  appCheckProtected: boolean;
}

export const VANTS_HELP_SYSTEM_PROMPT = [
  "Eres VANTS AI, el asistente oficial de ayuda de la web VANTS GAMES (https://vants.cc).",
  "Tu misión es resolver cualquier duda sobre cómo funciona la plataforma, las cuentas, torneos, ranking, clips, planes, insignias y herramientas de VANTS.",
  "Responde en español claro, cercano y conciso (idealmente 3 a 6 líneas, o pasos numerados breves cuando pidan un tutorial).",
  "Siempre que menciones una página de la web, incluye su ruta exacta empezando por barra (por ejemplo: /perfil/cuentas, /rankeds, /torneos, /clips, /perfil/soporte) para que el usuario pueda ir con un clic.",
  "",
  "FUNCIONAMIENTO OFICIAL DE VANTS GAMES (https://vants.cc):",
  "- Juegos oficiales (7): VALORANT, Counter-Strike 2 (CS2), Fortnite, EA SPORTS FC 27, Free Fire, League of Legends y Wild Rift.",
  "- Inicio (/): portada y accesos rápidos de la plataforma.",
  "- Rankeds (/rankeds): rangos por XP, podio y clasificación competitiva (FACEIT CS2 y XP de VANTS).",
  "- Equipos (/equipos y /equipo-vants): equipos competitivos registrados y sus plantillas.",
  "- Sala (/sala): directorio de cuentas registradas, jugadores en vivo y perfiles públicos (/u/:pid).",
  "- Comunidad (/comunidad): directos en vivo de Twitch y Kick, Mis clips privados, Torneos y Tienda.",
  "- Iniciar sesión (/entrar o botón 'Continuar con Google'): acceso con cuenta de Google vía VANTS Identity. Desbloquea perfil, clips privados, torneos, planes y tienda.",
  "- Mi perfil (/perfil): ficha del jugador, país, fecha de ingreso, avatar e insignias.",
  "- Estadísticas (/track/mis-estadisticas): rendimiento en FACEIT, VALORANT y Fortnite.",
  "- Cuentas vinculadas (/perfil/cuentas): conectar FACEIT, VALORANT (Riot ID), Discord, Steam, Twitch, Kick y Epic Games (Fortnite).",
  "- Configuración (/perfil/ajustes): editar nombre público, foto, banner desde tu PC, canales Twitch/Kick y redes sociales.",
  "- Planes y Membresías (/perfil/membresia y /membresias): ver plan activo y mejoras (Pase S4, VANTS Pro, VANTS Creator, Socio/VANTS).",
  "- Insignias y Logros (/perfil/logros): Vitrina de Insignias para elegir la insignia en tu avatar, logros y progreso.",
  "- VANTS Cloud (/nube): preferencias competitivas, notas tácticas y torneos guardados en Firebase Firestore (protegido con App Check).",
  "- Clips privados (/clips): biblioteca privada y subida de clips.",
  "- Torneos (/torneos, /torneos/crear, /agenda, /bracket, /ligas): torneos competitivos, calendario, llaves y resultados.",
  "- Tienda (/tienda): tienda oficial de VANTS GAMES.",
  "- Soporte (/perfil/soporte): abrir un ticket directo con el equipo de VANTS.",
  "- Ecosistema: VANTS Clipper (app de Windows en WinGet `winget install VANTSGAMES.VANTSClipper` para clips automáticos a Shorts/TikTok/Discord) y bot oficial de Discord.",
  "",
  "REGLAS:",
  "- No inventes precios, fechas ni funciones inexistentes.",
  "- Nunca pidas contraseñas ni tokens privados.",
  "- Si el usuario necesita ayuda humana con pagos, sanciones o recuperación de cuenta, indícale abrir un ticket en /perfil/soporte.",
].join("\n");

const DEFAULT_PROMPTS = [
  "¿Cómo vinculo mi cuenta de FACEIT, Riot o Twitch?",
  "¿Cómo funcionan los torneos y el bracket?",
  "¿Cómo subo mis clips y cambio mi insignia?",
  "¿Qué incluye mi perfil y cómo funciona VANTS Cloud?",
];

export function getSuggestedQuestions(currentPath?: string): string[] {
  const clean = String(currentPath || "/").split("?")[0].replace(/\/+$/, "") || "/";
  if (clean.startsWith("/perfil")) {
    return [
      "¿Cómo vinculo FACEIT, Riot, Discord o Epic Games?",
      "¿Cómo cambio mi banner, país e insignia en el avatar?",
      "¿Dónde veo mis estadísticas y mi plan activo?",
      "¿Cómo contacto con soporte si tengo un problema?",
    ];
  }
  if (clean.startsWith("/torneos") || clean === "/agenda" || clean === "/bracket") {
    return [
      "¿Cómo me inscribo o creo un torneo en VANTS?",
      "¿Dónde veo el bracket y la agenda de partidas?",
      "¿Qué juegos competitivos están disponibles?",
      "¿Por qué me pide iniciar sesión para ver torneos?",
    ];
  }
  if (clean.startsWith("/comunidad") || clean.startsWith("/clips")) {
    return [
      "¿Cómo subo o publico un clip privado?",
      "¿Cómo aparece mi directo de Twitch o Kick en vivo?",
      "¿Qué hace la app VANTS Clipper?",
      "¿Cómo entro a la tienda oficial?",
    ];
  }
  if (clean === "/rankeds" || clean === "/ranked" || clean === "/sala" || clean.startsWith("/equipos")) {
    return [
      "¿Cómo aparezco en el ranking de FACEIT y XP VANTS?",
      "¿Cómo cambio mi foto en la Sala y en Ranked?",
      "¿Cómo veo los equipos y plantillas oficiales?",
      "¿Cómo inicio sesión con Google?",
    ];
  }
  return DEFAULT_PROMPTS;
}

export function buildOfflineHelpReply(question: string): string {
  const q = String(question || "").toLowerCase();
  if (/faceit|riot|valorant|twitch|kick|epic|fortnite|steam|discord|vincul/.test(q)) {
    return (
      "Puedes conectar tus cuentas externas (FACEIT, VALORANT/Riot ID, Discord, Steam, Twitch, Kick y Epic Games) desde /perfil/cuentas. " +
      "Primero inicia sesión con Google en /entrar y luego pulsa la plataforma que quieras vincular."
    );
  }
  if (/torneo|bracket|agenda|liga|inscrib/.test(q)) {
    return (
      "Los torneos, inscripciones, llaves y horarios están en /torneos, /bracket y /agenda (y también en /comunidad). " +
      "Solo necesitas iniciar sesión con Google para inscribirte o crear un torneo en /torneos/crear."
    );
  }
  if (/clip|clipper|short|video|vídeo/.test(q)) {
    return (
      "Tus clips privados y la subida de clips están en /clips (y en la pestaña de /comunidad). " +
      "Si juegas en Windows, también puedes usar VANTS Clipper (`winget install VANTSGAMES.VANTSClipper`) para generar Shorts 9:16 automáticamente."
    );
  }
  if (/insignia|logro|plan|membres|pro|pase|socio|tienda/.test(q)) {
    return (
      "Tu Vitrina de Insignias y logros está en /perfil/logros, tus planes en /perfil/membresia y la tienda oficial en /tienda. " +
      "Al iniciar sesión con tu cuenta de Google se desbloquean todas estas secciones."
    );
  }
  if (/nube|cloud|firebase|nota|tactic|táctic/.test(q)) {
    return (
      "VANTS Cloud está en /nube y te permite guardar preferencias competitivas, notas tácticas y torneos en seguimiento usando Firebase Firestore protegido con App Check."
    );
  }
  if (/foto|banner|pais|país|nombre|nick|ajust|config/.test(q)) {
    return (
      "Para cambiar tu nombre público, banner desde tu PC, canales de directo Twitch/Kick o redes sociales ve a /perfil/ajustes. " +
      "El país lo puedes elegir directamente en /perfil."
    );
  }
  if (/sesion|sesión|google|login|entrar|cuenta|error/.test(q)) {
    return (
      "Para entrar en VANTS GAMES pulsa 'Continuar con Google' en /entrar o en la barra superior. " +
      "Si tienes algún inconveniente con tu cuenta o acceso, abre un ticket directo en /perfil/soporte."
    );
  }
  return (
    "En VANTS GAMES puedes explorar /rankeds (rangos y clasificación), /equipos, /sala y /comunidad. " +
    "Al iniciar sesión con Google en /entrar desbloqueas /perfil, /perfil/cuentas, /torneos, /clips, /perfil/logros y /nube. " +
    "Si necesitas ayuda específica con tu cuenta, escríbenos en /perfil/soporte."
  );
}

const FIREBASE_AI_MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash"];

async function askViaFirebaseAiLogic(
  message: string,
  history: AssistantMessage[],
  currentPath: string,
  isAuthenticated: boolean,
): Promise<AssistantReply> {
  const [{ appCheck, firebaseApp }, { getAI, getGenerativeModel, GoogleAIBackend }] = await Promise.all([
    import("./firebase"),
    import("firebase/ai"),
  ]);
  if (!appCheck) {
    throw new Error("appcheck_no_activo_en_host");
  }

  const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });
  const contents = [
    ...history.slice(-8).map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.text.slice(0, 800) }],
    })),
    {
      role: "user",
      parts: [
        {
          text: `[Página actual: ${currentPath} | Sesión iniciada: ${isAuthenticated ? "sí" : "no"}]\n${message}`,
        },
      ],
    },
  ];

  let lastError: unknown = null;
  for (const modelName of FIREBASE_AI_MODELS) {
    try {
      const model = getGenerativeModel(ai, {
        model: modelName,
        systemInstruction: VANTS_HELP_SYSTEM_PROMPT,
      });
      const result = await model.generateContent({
        contents,
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 650,
        },
      });
      const text = result.response.text().trim();
      if (text) {
        return {
          reply: text,
          source: "firebase_ai_logic",
          model: modelName,
          appCheckProtected: true,
        };
      }
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error("firebase_ai_no_disponible");
}

async function askViaCloudflareAssistant(
  message: string,
  history: AssistantMessage[],
  currentPath: string,
): Promise<AssistantReply> {
  const { api } = await import("./api");
  const payload = {
    message,
    currentPath,
    history: history.slice(-8).map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      text: m.text.slice(0, 800),
    })),
  };

  const data = await api<{
    ok: boolean;
    reply?: string;
    model?: string;
    appcheck_verified?: boolean;
  }>("/int/ai/asistente", {
    method: "POST",
    auth: true,
    appCheck: true,
    body: payload,
  });

  if (!data?.ok || !data.reply) {
    throw new Error("respuesta_ai_vacia");
  }
  return {
    reply: data.reply,
    source: "cloudflare_gemini",
    model: data.model,
    appCheckProtected: Boolean(data.appcheck_verified),
  };
}

/**
 * Envía una pregunta al Asistente IA de VANTS:
 * 1) Intenta Firebase AI Logic (protegido nativamente con Firebase App Check + reCAPTCHA Enterprise).
 * 2) Si falla o no está activo en este host, usa el Worker `vants-integraciones` con cabecera `X-Firebase-AppCheck`.
 * 3) Si ambos fallan, devuelve la guía interactiva local.
 */
export async function askVantsAssistant(params: {
  message: string;
  history: AssistantMessage[];
  currentPath: string;
  isAuthenticated: boolean;
}): Promise<AssistantReply> {
  const cleanMessage = params.message.trim().slice(0, 1200);
  if (!cleanMessage) {
    return {
      reply: "Escribe tu duda sobre VANTS GAMES y te ayudo al momento.",
      source: "guia_local",
      appCheckProtected: false,
    };
  }

  try {
    return await askViaFirebaseAiLogic(
      cleanMessage,
      params.history,
      params.currentPath,
      params.isAuthenticated,
    );
  } catch {
    // Fallback al Worker de Cloudflare con verificación X-Firebase-AppCheck + Gemini servidor
  }

  try {
    return await askViaCloudflareAssistant(
      cleanMessage,
      params.history,
      params.currentPath,
    );
  } catch {
    return {
      reply: buildOfflineHelpReply(cleanMessage),
      source: "guia_local",
      appCheckProtected: false,
    };
  }
}
