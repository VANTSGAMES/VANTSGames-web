/**
 * Analítica de crecimiento y métrica norte WCAU (PostHog-ready, privacy-first).
 * -----------------------------------------------------------------------------
 * - WCAU (Weekly Competitive Active Users): jugadores únicos con >=1 acción
 *   competitiva real/semana (inscripción torneo, partida verificada, LFG o clip).
 * - No-op seguro si no hay clave pública configurada o si el usuario hizo opt-out.
 * - Limpia cualquier campo PII (email, token, password, secret) antes de emitir.
 */

export type GrowthEventName =
  | "player_registered"
  | "profile_completed"
  | "account_linked"
  | "tournament_joined"
  | "match_synced"
  | "lfg_replied"
  | "clip_published"
  | "referral_shared";

const WCAU_COMPETITIVE_EVENTS = new Set<GrowthEventName>([
  "tournament_joined",
  "match_synced",
  "lfg_replied",
  "clip_published",
]);

const FORBIDDEN_PII_KEYS = /email|mail|token|secret|password|phone|address|ip/i;

export function isWcauCompetitiveEvent(event: GrowthEventName): boolean {
  return WCAU_COMPETITIVE_EVENTS.has(event);
}

export function sanitizeAnalyticsProps(props: Record<string, unknown> = {}): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(props)) {
    if (!k || FORBIDDEN_PII_KEYS.test(k)) continue;
    if (typeof v === "string") out[k] = v.slice(0, 120);
    else if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    else if (typeof v === "boolean") out[k] = v;
  }
  return out;
}

export interface AnalyticsConfig {
  apiKey?: string;
  apiHost?: string;
  optOut?: boolean;
  fetchImpl?: typeof fetch;
}

export function createGrowthAnalytics(config: AnalyticsConfig = {}) {
  const apiKey = (config.apiKey || "").trim();
  const apiHost = (config.apiHost || "https://us.i.posthog.com").replace(/\/$/, "");
  const fetchImpl = config.fetchImpl ?? fetch;

  return {
    enabled: Boolean(apiKey && !config.optOut),
    async track(
      event: GrowthEventName,
      distinctId: string,
      props: Record<string, unknown> = {},
    ): Promise<{ sent: boolean; wcau: boolean; reason?: string }> {
      const wcau = isWcauCompetitiveEvent(event);
      if (config.optOut) return { sent: false, wcau, reason: "opted_out" };
      if (!apiKey) return { sent: false, wcau, reason: "not_configured" };
      const safeId = String(distinctId || "").trim().slice(0, 128);
      if (!safeId) return { sent: false, wcau, reason: "missing_distinct_id" };

      const payload = {
        api_key: apiKey,
        event,
        distinct_id: safeId,
        properties: {
          ...sanitizeAnalyticsProps(props),
          vants_wcau: wcau,
          $lib: "vants-web-analytics",
        },
        timestamp: new Date().toISOString(),
      };
      try {
        const res = await fetchImpl(`${apiHost}/capture/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        return { sent: res.ok, wcau, ...(res.ok ? {} : { reason: `http_${res.status}` }) };
      } catch {
        return { sent: false, wcau, reason: "network_error" };
      }
    },
  };
}
