/**
 * Cliente server-side de PagerDuty (Events API v2 y Change Events API) para VANTS GAMES.
 *
 * Lee credenciales exclusivamente desde variables de entorno del servidor:
 *   - PAGERDUTY_ROUTING_KEY (Events API v2 — incidentes)
 *   - PAGERDUTY_CHANGE_ROUTING_KEY (opcional; si falta usa PAGERDUTY_ROUTING_KEY)
 *
 * Nunca expone claves ni secretos al cliente ni los registra en logs.
 */

const PAGERDUTY_EVENTS_URL = "https://events.pagerduty.com/v2/enqueue";
const PAGERDUTY_CHANGE_URL = "https://events.pagerduty.com/v2/change/enqueue";

export const VALID_PD_ACTIONS = ["trigger", "acknowledge", "resolve"] as const;
export type PagerDutyAction = (typeof VALID_PD_ACTIONS)[number];

export const VALID_PD_SEVERITIES = ["critical", "error", "warning", "info"] as const;
export type PagerDutySeverity = (typeof VALID_PD_SEVERITIES)[number];

export interface PagerDutyEventInput {
  action?: string;
  severity?: string;
  summary?: string;
  source?: string;
  component?: string;
  group?: string;
  dedupKey?: string;
  url?: string;
  customDetails?: Record<string, unknown>;
}

export interface ValidatedPagerDutyEvent {
  action: PagerDutyAction;
  severity: PagerDutySeverity;
  summary: string;
  source: string;
  component: string;
  group: string;
  dedupKey?: string;
  url?: string;
  customDetails?: Record<string, unknown>;
}

export interface PagerDutyChangeEventInput {
  summary: string;
  source?: string;
  linkHref?: string;
  linkText?: string;
  customDetails?: Record<string, unknown>;
}

export interface PagerDutyResult {
  sent: boolean;
  skipped?: boolean;
  status?: number;
  dedupKey?: string;
  message?: string;
}

function isSafeHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function clamp(raw: unknown, maxLen: number): string {
  return String(raw ?? "").trim().slice(0, maxLen);
}

export function validatePagerDutyEventInput(
  input: PagerDutyEventInput,
): { ok: true; data: ValidatedPagerDutyEvent } | { ok: false; error: string } {
  const rawAction = clamp(input.action || "trigger", 20).toLowerCase();
  if (!(VALID_PD_ACTIONS as readonly string[]).includes(rawAction)) {
    return {
      ok: false,
      error: "Acción inválida. Usa 'trigger', 'acknowledge' o 'resolve'.",
    };
  }
  const action = rawAction as PagerDutyAction;

  const rawSeverity = clamp(input.severity || "error", 20).toLowerCase();
  if (!(VALID_PD_SEVERITIES as readonly string[]).includes(rawSeverity)) {
    return {
      ok: false,
      error: "Severidad inválida. Usa 'critical', 'error', 'warning' o 'info'.",
    };
  }
  const severity = rawSeverity as PagerDutySeverity;

  const summary = clamp(input.summary, 1024);
  if (action === "trigger" && summary.length < 3) {
    return {
      ok: false,
      error: "El resumen de la alerta es obligatorio (mínimo 3 caracteres).",
    };
  }

  const dedupKey = clamp(input.dedupKey, 255) || undefined;
  if ((action === "acknowledge" || action === "resolve") && !dedupKey) {
    return {
      ok: false,
      error: "Para reconocer o resolver un incidente debes indicar 'dedupKey'.",
    };
  }

  const rawUrl = clamp(input.url, 500);
  if (rawUrl && !isSafeHttpsUrl(rawUrl)) {
    return {
      ok: false,
      error: "La URL del enlace debe usar protocolo https://.",
    };
  }

  const source = clamp(input.source, 120) || "vants.cc";
  const component = clamp(input.component, 80) || "server";
  const group = clamp(input.group, 80) || "vants-prod";

  return {
    ok: true,
    data: {
      action,
      severity,
      summary: summary || "Actualización de incidente en VANTS GAMES",
      source,
      component,
      group,
      dedupKey,
      url: rawUrl || undefined,
      customDetails:
        input.customDetails &&
        typeof input.customDetails === "object" &&
        !Array.isArray(input.customDetails)
          ? input.customDetails
          : undefined,
    },
  };
}

export function getPagerDutyRoutingKey(): string | null {
  const key = (process.env.PAGERDUTY_ROUTING_KEY || "").trim();
  return key || null;
}

export function getPagerDutyChangeRoutingKey(): string | null {
  const key = (
    process.env.PAGERDUTY_CHANGE_ROUTING_KEY ||
    process.env.PAGERDUTY_ROUTING_KEY ||
    ""
  ).trim();
  return key || null;
}

export function getPagerDutyStatus() {
  return {
    configured: Boolean(getPagerDutyRoutingKey()),
    changeEventsConfigured: Boolean(getPagerDutyChangeRoutingKey()),
    connectedIntegrations: [
      "express-server-errors",
      "cloudflare-worker-integraciones",
      "github-actions-deploy-and-rollback",
    ] as const,
  };
}

export async function sendPagerDutyEvent(
  input: PagerDutyEventInput,
  fetchImpl: typeof fetch = fetch,
): Promise<PagerDutyResult> {
  const routingKey = getPagerDutyRoutingKey();
  if (!routingKey) {
    return {
      sent: false,
      skipped: true,
      message: "PAGERDUTY_ROUTING_KEY no configurada en el entorno del servidor.",
    };
  }

  const validated = validatePagerDutyEventInput(input);
  if (!validated.ok) {
    return { sent: false, message: validated.error };
  }

  const evt = validated.data;
  const body: Record<string, unknown> = {
    routing_key: routingKey,
    event_action: evt.action,
  };

  if (evt.dedupKey) {
    body.dedup_key = evt.dedupKey;
  }

  if (evt.action === "trigger") {
    body.payload = {
      summary: evt.summary,
      source: evt.source,
      severity: evt.severity,
      component: evt.component,
      group: evt.group,
      timestamp: new Date().toISOString(),
      ...(evt.customDetails ? { custom_details: evt.customDetails } : {}),
    };
    body.links = [
      {
        href: evt.url || "https://vants.cc",
        text: evt.url ? "Abrir recurso en VANTS GAMES" : "Ir a vants.cc",
      },
    ];
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const response = await fetchImpl(PAGERDUTY_EVENTS_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const json = (await response.json().catch(() => ({}))) as {
      dedup_key?: string;
      message?: string;
    };
    return {
      sent: response.ok,
      status: response.status,
      dedupKey: json.dedup_key || evt.dedupKey,
      message: json.message,
    };
  } catch (err) {
    return {
      sent: false,
      message: err instanceof Error ? err.message : "Error de red con PagerDuty",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function sendPagerDutyChangeEvent(
  input: PagerDutyChangeEventInput,
  fetchImpl: typeof fetch = fetch,
): Promise<PagerDutyResult> {
  const routingKey = getPagerDutyChangeRoutingKey();
  if (!routingKey) {
    return {
      sent: false,
      skipped: true,
      message: "PAGERDUTY_CHANGE_ROUTING_KEY / PAGERDUTY_ROUTING_KEY no configurada.",
    };
  }

  const summary = clamp(input.summary, 1024);
  if (summary.length < 3) {
    return { sent: false, message: "Resumen de evento de cambio inválido." };
  }

  const body: Record<string, unknown> = {
    routing_key: routingKey,
    payload: {
      summary,
      source: clamp(input.source, 120) || "vants.cc",
      timestamp: new Date().toISOString(),
      ...(input.customDetails ? { custom_details: input.customDetails } : {}),
    },
  };

  if (input.linkHref && isSafeHttpsUrl(input.linkHref)) {
    body.links = [
      {
        href: input.linkHref,
        text: clamp(input.linkText, 120) || "Ver despliegue",
      },
    ];
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const response = await fetchImpl(PAGERDUTY_CHANGE_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const json = (await response.json().catch(() => ({}))) as { message?: string };
    return {
      sent: response.ok,
      status: response.status,
      message: json.message,
    };
  } catch (err) {
    return {
      sent: false,
      message: err instanceof Error ? err.message : "Error de red con PagerDuty",
    };
  } finally {
    clearTimeout(timer);
  }
}

export function notifyServerErrorToPagerDuty(params: {
  method: string;
  path: string;
  status: number;
  message: string;
}): void {
  if (!getPagerDutyRoutingKey()) return;
  const dedupKey = `vants-server:${params.method.toUpperCase()}:${params.path.slice(0, 120)}`;
  void sendPagerDutyEvent({
    action: "trigger",
    severity: params.status >= 503 ? "critical" : "error",
    summary: `[VANTS Server ${params.status}] ${params.method.toUpperCase()} ${params.path}: ${params.message}`.slice(
      0,
      1024,
    ),
    source: "vants.cc",
    component: "express-server",
    group: "vants-prod",
    dedupKey,
    customDetails: {
      method: params.method,
      path: params.path,
      status: params.status,
    },
  }).catch(() => {
    // Nunca romper el manejo de respuestas HTTP por fallos de monitoreo externo
  });
}
