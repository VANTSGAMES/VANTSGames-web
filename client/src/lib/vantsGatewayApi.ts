/**
 * Cliente tipado del VANTS AI Gateway (PR-3 · Preview / Staging).
 * -----------------------------------------------------------------------------
 * - Enruta a `/gateway` por defecto (aislado en Preview; nunca habla directo
 *   con servicios de producción).
 * - Genera `Idempotency-Key` automático en POST /api/v1/missions.
 * - Nunca incluye campos de confianza del cliente (`userRole`, `tenantId`,
 *   `organizationId`, `permissions`) en el payload.
 */

export type GatewayAgentId =
  | "scout"
  | "tactics"
  | "sponsor"
  | "community"
  | "platform_ops"
  | "intel"
  | "growth"
  | "tournament"
  | "creator"
  | "support";

export interface GatewayAgentDescriptor {
  id: GatewayAgentId;
  label: string;
  status: "available" | "paused" | "degraded" | "unavailable";
  capabilities?: string[];
}

export interface CreateGatewayMissionInput {
  prompt: string;
  sourceApp?: "web" | "desktop" | "android" | "discord" | "internal";
  targetAgent?: GatewayAgentId;
  game?: string;
  language?: "es" | "en";
  context?: Record<string, unknown>;
  idempotencyKey?: string;
}

export interface GatewayMissionAccepted {
  missionId: string;
  status: "queued";
  traceId: string;
  statusUrl?: string;
}

export interface GatewayMissionRecord {
  missionId: string;
  status:
    | "queued"
    | "planning"
    | "running"
    | "pending_approval"
    | "completed"
    | "failed"
    | "cancelled"
    | "expired";
  summary?: string;
  selectedAgents?: string[];
  approvalsPending?: number;
  traceId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GatewayApprovalItem {
  approvalId: string;
  missionId: string;
  actionId: string;
  tool: string;
  label: string;
  argumentsJson: string;
  risk: "low" | "medium" | "high";
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

export interface GatewayClientOptions {
  baseUrl?: string;
  getToken: () => Promise<string | null> | string | null;
  fetchImpl?: typeof fetch;
}

function defaultIdempotencyKey(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") {
    return `idem_${c.randomUUID()}`;
  }
  return `idem_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

export function buildSafeMissionBody(input: CreateGatewayMissionInput): Record<string, unknown> {
  const prompt = String(input.prompt || "").trim().slice(0, 4000);
  const body: Record<string, unknown> = {
    prompt,
    sourceApp: input.sourceApp || "web",
    language: input.language === "en" ? "en" : "es",
  };
  if (input.targetAgent) body.targetAgent = input.targetAgent;
  if (input.game) body.game = String(input.game).trim().slice(0, 64);
  if (input.context && typeof input.context === "object" && !Array.isArray(input.context)) {
    const entries = Object.entries(input.context).slice(0, 30);
    body.context = Object.fromEntries(entries);
  }
  return body;
}

export function createVantsGatewayClient(opts: GatewayClientOptions) {
  const baseUrl = (opts.baseUrl ?? "/gateway").replace(/\/$/, "");
  const fetchImpl = opts.fetchImpl ?? fetch;

  async function request<T>(
    path: string,
    init: { method?: string; body?: unknown; extraHeaders?: Record<string, string>; auth?: boolean } = {},
  ): Promise<T> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      ...(init.extraHeaders || {}),
    };
    if (init.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    if (init.auth !== false) {
      const token = await opts.getToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetchImpl(`${baseUrl}${path}`, {
      method: init.method || "GET",
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = (data as { message?: string; error?: string; code?: string }).message
        || (data as { error?: string; code?: string }).error
        || (data as { code?: string }).code
        || `gateway_http_${res.status}`;
      throw new Error(msg);
    }
    return data as T;
  }

  return {
    health: () => request<{ ok: boolean; service: string; env: string; dryRun: boolean }>("/healthz", { auth: false }),
    agents: () => request<{ agents: GatewayAgentDescriptor[] }>("/api/v1/agents"),
    createMission: (input: CreateGatewayMissionInput) =>
      request<GatewayMissionAccepted>("/api/v1/missions", {
        method: "POST",
        body: buildSafeMissionBody(input),
        extraHeaders: { "Idempotency-Key": input.idempotencyKey || defaultIdempotencyKey() },
      }),
    listMissions: (status?: string, limit = 25) => {
      const q = new URLSearchParams({ limit: String(limit) });
      if (status) q.set("status", status);
      return request<{ missions: GatewayMissionRecord[] }>(`/api/v1/missions?${q.toString()}`);
    },
    getMission: (missionId: string) =>
      request<GatewayMissionRecord>(`/api/v1/missions/${encodeURIComponent(missionId)}`),
    cancelMission: (missionId: string) =>
      request<{ missionId: string; status: string }>(`/api/v1/missions/${encodeURIComponent(missionId)}/cancel`, {
        method: "POST",
      }),
    listApprovals: () => request<{ approvals: GatewayApprovalItem[] }>("/api/v1/approvals"),
    decideApproval: (approvalId: string, decision: "approve" | "reject", note?: string) =>
      request<{ approvalId: string; status: string; dryRun: boolean }>(
        `/api/v1/approvals/${encodeURIComponent(approvalId)}/decision`,
        { method: "POST", body: { decision, ...(note ? { note: note.slice(0, 500) } : {}) } },
      ),
    audit: () => request<{ events: Array<Record<string, unknown>> }>("/api/v1/audit"),
  };
}
