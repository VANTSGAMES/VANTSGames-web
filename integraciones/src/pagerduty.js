// VANTS · Integraciones — Alertas a PagerDuty (Events API v2) y puente Webhooks v3 -> Discord
// Usa únicamente secretos del Worker (nunca en código):
//   - PAGERDUTY_ROUTING_KEY (saliente: Worker -> PagerDuty Events API v2)
//   - PAGERDUTY_WEBHOOK_SECRET (entrante: verificación HMAC-SHA256 de X-PagerDuty-Signature)
//   - DISCORD_ALERTS_WEBHOOK_URL (saliente: Webhook del canal de staff en Discord)

const PAGERDUTY_EVENTS_URL = 'https://events.pagerduty.com/v2/enqueue';
const MAX_WEBHOOK_BYTES = 128 * 1024;
const VALID_SEVERITIES = new Set(['critical', 'error', 'warning', 'info']);

const DISCORD_WEBHOOK_RE =
  /^https:\/\/(?:canary\.|ptb\.)?(?:discord\.com|discordapp\.com)\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+$/;

export function isValidDiscordWebhookUrl(raw) {
  return DISCORD_WEBHOOK_RE.test(String(raw || '').trim());
}

function timingSafeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function computePagerDutyV1Signature(rawBody, secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(String(secret)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(String(rawBody)));
  const hex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return 'v1=' + hex;
}

/**
 * Verifica la cabecera `X-PagerDuty-Signature` (formato v3: `v1=<hex>,v1=<hex>`).
 */
export async function verifyPagerDutyV3Signature(rawBody, signatureHeader, secret) {
  if (!secret || !signatureHeader) return false;
  const expected = await computePagerDutyV1Signature(rawBody, secret);
  const candidates = String(signatureHeader)
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^v1=[0-9a-f]{64}$/i.test(s));
  for (const sig of candidates) {
    if (timingSafeEqualHex(sig.toLowerCase(), expected.toLowerCase())) {
      return true;
    }
  }
  return false;
}

const EVENT_STYLE = {
  'incident.triggered': { label: 'Incidente abierto', emoji: '🚨', color: 0xe11d48 },
  'incident.escalated': { label: 'Incidente escalado', emoji: '🔥', color: 0xe11d48 },
  'incident.acknowledged': { label: 'Incidente reconocido', emoji: '🛠️', color: 0xf59e0b },
  'incident.reassigned': { label: 'Incidente reasignado', emoji: '🔁', color: 0xf59e0b },
  'incident.resolved': { label: 'Incidente resuelto', emoji: '✅', color: 0x10b981 },
  'incident.priority_updated': { label: 'Prioridad actualizada', emoji: '⚡', color: 0xf59e0b },
  'pagey.ping': { label: 'Prueba de conexión', emoji: '📡', color: 0x3b82f6 },
};

function clampText(value, maxLen) {
  return String(value ?? '').trim().slice(0, maxLen);
}

export function buildDiscordEmbedFromPagerDuty(payload) {
  const event = (payload && payload.event) || {};
  const eventType = clampText(event.event_type || 'incident.updated', 80);
  const style = EVENT_STYLE[eventType] || { label: eventType, emoji: '🔔', color: 0x64748b };
  const data = (event && event.data) || {};

  if (eventType === 'pagey.ping') {
    return {
      username: 'VANTS · PagerDuty',
      embeds: [
        {
          title: `${style.emoji} ${style.label} · VANTS GAMES`,
          description: 'Conexión de Webhook v3 de PagerDuty hacia Discord verificada correctamente.',
          color: style.color,
          timestamp: event.occurred_at || new Date().toISOString(),
          footer: { text: 'vants-integraciones · PagerDuty v3' },
        },
      ],
    };
  }

  const number = data.number || data.incident_number;
  const titleBase = clampText(data.title || data.summary || 'Evento de PagerDuty', 200);
  const title = clampText(
    `${style.emoji} ${number ? `#${number} · ` : ''}${titleBase}`,
    256,
  );
  const serviceName = clampText(
    (data.service && data.service.summary) || 'vants core',
    120,
  );
  const urgency = clampText(data.urgency || 'high', 40);
  const status = clampText(data.status || style.label, 40);
  const assignees = Array.isArray(data.assignees)
    ? data.assignees.map((a) => clampText(a && a.summary, 60)).filter(Boolean).join(', ')
    : '';
  const htmlUrl =
    typeof data.html_url === 'string' && /^https:\/\//.test(data.html_url)
      ? data.html_url.slice(0, 500)
      : undefined;

  const fields = [
    { name: 'Evento', value: style.label, inline: true },
    { name: 'Servicio', value: serviceName, inline: true },
    { name: 'Urgencia / Estado', value: `${urgency} · ${status}`, inline: true },
  ];
  if (assignees) {
    fields.push({ name: 'Asignado a', value: clampText(assignees, 256), inline: false });
  }

  return {
    username: 'VANTS · PagerDuty',
    embeds: [
      {
        title,
        ...(htmlUrl ? { url: htmlUrl } : {}),
        color: style.color,
        fields,
        timestamp: event.occurred_at || new Date().toISOString(),
        footer: { text: `vants-integraciones · ${eventType}` },
      },
    ],
  };
}

export async function handlePagerDutyDiscordWebhook(req, env, { json }, fetchImpl = fetch) {
  const secret = String((env && env.PAGERDUTY_WEBHOOK_SECRET) || '').trim();
  const discordUrl = String((env && env.DISCORD_ALERTS_WEBHOOK_URL) || '').trim();

  if (!secret) {
    return json({ ok: false, error: 'pagerduty_webhook_secret_no_configurado' }, 503);
  }
  if (!isValidDiscordWebhookUrl(discordUrl)) {
    return json({ ok: false, error: 'discord_webhook_url_invalida_o_ausente' }, 503);
  }

  const rawBody = await req.text();
  if (rawBody.length > MAX_WEBHOOK_BYTES) {
    return json({ ok: false, error: 'payload_demasiado_grande' }, 413);
  }

  const sigHeader = req.headers.get('x-pagerduty-signature') || '';
  const validSig = await verifyPagerDutyV3Signature(rawBody, sigHeader, secret);
  if (!validSig) {
    return json({ ok: false, error: 'firma_pagerduty_invalida' }, 401);
  }

  let parsed;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return json({ ok: false, error: 'json_invalido' }, 400);
  }

  const discordPayload = buildDiscordEmbedFromPagerDuty(parsed);
  try {
    const res = await fetchImpl(discordUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(discordPayload),
    });
    if (!res.ok) {
      return json({ ok: false, error: 'discord_rechazo_webhook', status: res.status }, 502);
    }
    return json({ ok: true, forwarded: true });
  } catch (err) {
    console.error('pagerduty_discord_forward_failed', String((err && err.message) || err));
    return json({ ok: false, error: 'error_enviando_a_discord' }, 502);
  }
}

export async function alertarPagerDuty(env, {
  summary,
  severity = 'error',
  component = 'vants-integraciones',
  dedupKey,
  details = {},
  url = 'https://int.vants.cc/salud',
}) {
  const routingKey = String((env && env.PAGERDUTY_ROUTING_KEY) || '').trim();
  if (!routingKey) return { sent: false, skipped: true };

  const safeSeverity = VALID_SEVERITIES.has(severity) ? severity : 'error';
  const payload = {
    routing_key: routingKey,
    event_action: 'trigger',
    ...(dedupKey ? { dedup_key: String(dedupKey).slice(0, 255) } : {}),
    payload: {
      summary: String(summary || 'Error en Worker vants-integraciones').slice(0, 1024),
      source: 'int.vants.cc',
      severity: safeSeverity,
      component: String(component || 'vants-integraciones').slice(0, 80),
      group: 'vants-workers',
      timestamp: new Date().toISOString(),
      custom_details: details,
    },
    links: [
      {
        href: /^https:\/\//.test(String(url || '')) ? String(url) : 'https://vants.cc',
        text: 'Verificar estado de VANTS',
      },
    ],
  };

  try {
    const res = await fetch(PAGERDUTY_EVENTS_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return { sent: res.ok, status: res.status };
  } catch (err) {
    console.error('pagerduty_dispatch_failed', String((err && err.message) || err));
    return { sent: false };
  }
}
