import { GoogleGenAI } from "@google/genai";
import {
  DEFAULT_GCP_PROJECT_ID,
  DEFAULT_GCP_PROJECT_NUMBER,
  DEFAULT_INT_ORIGIN,
  DEFAULT_SITE_URL,
} from "../../client/src/lib/gcpConfig.ts";

let cachedClient: GoogleGenAI | null = null;
let cachedKeySignature: string | null = null;

/**
 * Indica si existe una clave de servidor GEMINI_API_KEY en el entorno actual.
 * Nunca devuelve ni registra el valor de la clave.
 */
export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

/**
 * Inicializa el SDK oficial @google/genai exclusivamente en el servidor
 * leyendo process.env.GEMINI_API_KEY (rotada y gestionada como secreto).
 */
export function getServerGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY no está configurada en los secretos del servidor.");
  }
  if (!cachedClient || cachedKeySignature !== `${apiKey.length}:${apiKey.slice(-4)}`) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    cachedKeySignature = `${apiKey.length}:${apiKey.slice(-4)}`;
  }
  return cachedClient;
}

/**
 * Metadatos públicos (sin secretos) del proyecto Google Cloud y destino Cloudflare Workers.
 */
export function getGcpRuntimeConfig() {
  return {
    projectId: (process.env.GCP_PROJECT_ID || process.env.VITE_GOOGLE_CLOUD_PROJECT_ID || DEFAULT_GCP_PROJECT_ID).trim(),
    projectNumber: (process.env.GCP_PROJECT_NUMBER || DEFAULT_GCP_PROJECT_NUMBER).trim(),
    deploymentTarget: "cloudflare-workers",
    siteUrl: (process.env.VITE_SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, ""),
    integrationsOrigin: (process.env.VITE_INT_ORIGIN || DEFAULT_INT_ORIGIN).replace(/\/+$/, ""),
    geminiConfigured: isGeminiConfigured(),
  };
}
