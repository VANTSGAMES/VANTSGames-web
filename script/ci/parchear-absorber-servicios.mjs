// Parche idempotente para absorber los Workers sin secretos propios (`vants-clipper-cloud` y `vants-ai`)
// directamente dentro del Worker principal `vants` bajo el dominio único `https://vants.cc`:
//   - `https://vants.cc/clipper/*` -> almacenamiento de clips en `env.CLIPS_KV` + D1 `env.DB` + auth `env.VANTS_INT`
//   - `https://vants.cc/ai` / `/ai/*` -> consola VANTS Command + proxy `/ai/gw/*` hacia `env.VANTS_GATEWAY`
//
// Permite retirar los Workers independientes `vants-clipper-cloud` y `vants-ai` junto con sus subdominios
// (`clips.vants.cc`, `ai.vants.cc`) sin perder ninguna función ni requerir secretos nuevos.
//
// Uso: node script/ci/parchear-absorber-servicios.mjs src/worker.js

import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const MARCA = "/* VANTS_ABSORB_CLIPPER_AI_V1 */";
export const ANCLA_V1 = "    /* VANTS_RUTAS_UNICAS_V1 */";
export const ANCLA_BASE = "    // 2. Activar Sitemap para Google y rutas de Kick";

const AI_CONSOLE_HTML = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>VANTS Command · Central de Agentes IA</title>
<meta name="description" content="Central autónoma de los 10 agentes IA de VANTS GAMES con Gemini en tiempo real y Juez Automático." />
<style>
  :root {
    --bg: #08080a;
    --panel: #111217;
    --panel-2: #171820;
    --border: rgba(255,255,255,0.09);
    --text: #f3f4f6;
    --muted: #9ca3af;
    --red: #e30613;
    --red-hover: #ff1e2b;
    --green: #22c55e;
    --amber: #f59e0b;
    --blue: #3b82f6;
    --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    --sans: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: radial-gradient(circle at top right, rgba(227,6,19,0.14), transparent 38%), var(--bg);
    color: var(--text);
    font-family: var(--sans);
    line-height: 1.45;
  }
  a { color: inherit; text-decoration: none; }
  .topbar {
    position: sticky; top: 0; z-index: 20;
    display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
    padding: 14px 24px;
    background: rgba(8,8,10,0.94);
    backdrop-filter: blur(10px);
    border-bottom: 1px solid var(--border);
  }
  .brand { display: flex; align-items: center; gap: 12px; }
  .mark {
    width: 34px; height: 34px; border-radius: 8px;
    background: linear-gradient(135deg, var(--red), #8a040c);
    display: grid; place-items: center; font-weight: 900; letter-spacing: 0.04em;
  }
  .brand h1 { margin: 0; font-size: 16px; letter-spacing: 0.06em; text-transform: uppercase; }
  .brand small { display: block; color: var(--muted); font-size: 11px; }
  .pills { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .pill {
    font-family: var(--mono); font-size: 11px; font-weight: 700;
    padding: 4px 10px; border-radius: 999px;
    border: 1px solid var(--border); background: var(--panel); color: var(--muted);
  }
  .pill.green { color: var(--green); border-color: rgba(34,197,94,0.35); background: rgba(34,197,94,0.08); }
  .pill.blue { color: #93c5fd; border-color: rgba(59,130,246,0.4); background: rgba(59,130,246,0.1); }
  .pill.red { color: #ff6b74; border-color: rgba(227,6,19,0.5); background: rgba(227,6,19,0.14); }
  .wrap { max-width: 1240px; margin: 0 auto; padding: 22px 20px 60px; display: grid; gap: 18px; }
  .auth-banner {
    display: none; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap;
    background: linear-gradient(90deg, rgba(227,6,19,0.16), rgba(17,18,23,0.95));
    border: 1px solid rgba(227,6,19,0.45); border-radius: 14px; padding: 16px 18px;
  }
  .auth-banner.show { display: flex; }
  .auth-banner strong { display: block; font-size: 14.5px; }
  .auth-banner span { display: block; font-size: 12.5px; color: #d1d5db; margin-top: 2px; }
  .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; }
  .kpi { background: var(--panel); border: 1px solid var(--border); border-radius: 12px; padding: 14px 16px; }
  .kpi label { display: block; color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: 0.07em; }
  .kpi strong { display: block; font-size: 26px; margin-top: 4px; font-family: var(--mono); }
  .kpi strong.green { color: var(--green); }
  .kpi strong.red { color: #fca5a5; }
  .grid-main { display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 18px; }
  @media (max-width: 960px) { .grid-main { grid-template-columns: 1fr; } }
  .card { background: var(--panel); border: 1px solid var(--border); border-radius: 14px; padding: 18px; }
  .card-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }
  .card-head h2 { margin: 0; font-size: 14px; letter-spacing: 0.07em; text-transform: uppercase; }
  .muted { color: var(--muted); font-size: 12.5px; }
  .agents { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; }
  @media (max-width: 980px) { .agents { grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); } }
  .agent {
    text-align: left; cursor: pointer;
    background: var(--panel-2); border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px;
    color: var(--text); transition: border-color .15s, transform .15s;
  }
  .agent:hover { border-color: rgba(227,6,19,0.6); transform: translateY(-1px); }
  .agent.active { border-color: var(--red); background: rgba(227,6,19,0.12); }
  .agent .top { display: flex; justify-content: space-between; align-items: center; gap: 6px; }
  .agent strong { font-size: 13px; }
  .agent .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--green); flex-shrink: 0; }
  .agent .caps { margin-top: 6px; font-size: 11px; color: var(--muted); font-family: var(--mono); }
  textarea, select {
    width: 100%; background: #0c0d11; color: var(--text);
    border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px;
    font-family: var(--sans); font-size: 13.5px;
  }
  select { height: 40px; white-space: nowrap; }
  textarea { min-height: 92px; resize: vertical; }
  .row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin-top: 10px; }
  .row > * { flex: 1; min-width: 150px; }
  .btn {
    cursor: pointer; border: 1px solid var(--border); border-radius: 9px;
    padding: 9px 14px; font-size: 12.5px; font-weight: 700; letter-spacing: 0.04em;
    background: var(--panel-2); color: var(--text); transition: background .15s, border-color .15s;
    height: 40px; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  }
  .btn:hover { border-color: rgba(255,255,255,0.25); }
  .btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .btn.primary { background: var(--red); border-color: var(--red); color: #fff; }
  .btn.primary:hover:not(:disabled) { background: var(--red-hover); }
  .btn.ok { background: rgba(34,197,94,0.14); border-color: rgba(34,197,94,0.45); color: #86efac; }
  .btn.danger { background: rgba(227,6,19,0.14); border-color: rgba(227,6,19,0.45); color: #fca5a5; }
  .btn.sm { padding: 6px 10px; font-size: 11.5px; height: auto; }
  .presets { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
  .toast {
    margin-top: 12px; padding: 11px 13px; border-radius: 10px; font-family: var(--mono); font-size: 12px;
    border: 1px solid var(--border); background: #0c0d11; white-space: pre-wrap; word-break: break-word;
    display: none;
  }
  .toast.show { display: block; }
  .toast.ok { border-color: rgba(34,197,94,0.45); color: #bbf7d0; }
  .toast.err { border-color: rgba(227,6,19,0.55); color: #fecaca; }
  .list { display: grid; gap: 10px; max-height: 420px; overflow: auto; }
  .item { background: var(--panel-2); border: 1px solid var(--border); border-radius: 10px; padding: 12px; }
  .item-top { display: flex; justify-content: space-between; gap: 8px; align-items: center; flex-wrap: wrap; }
  .item code { font-family: var(--mono); font-size: 11px; color: var(--muted); }
  .item p { margin: 6px 0 0; font-size: 12.5px; color: #d1d5db; white-space: pre-wrap; }
  .badge {
    font-family: var(--mono); font-size: 10.5px; font-weight: 700; text-transform: uppercase;
    padding: 2px 8px; border-radius: 999px; border: 1px solid var(--border);
  }
  .badge.approved, .badge.completed, .badge.auto_executed, .badge.auto_approved { color: var(--green); border-color: rgba(34,197,94,0.45); }
  .badge.rejected, .badge.auto_rejected, .badge.deny { color: #fca5a5; border-color: rgba(227,6,19,0.5); }
</style>
</head>
<body>
  <header class="topbar">
    <div class="brand">
      <a class="mark" href="https://vants.cc" title="Volver a VANTS">V</a>
      <div>
        <h1>VANTS Command · AI Gateway Producción</h1>
        <small>Central autónoma de los 10 agentes IA · Conectada a VANTS-BUS, Discord y Gemini en vivo</small>
      </div>
    </div>
    <div class="pills">
      <span class="pill green" id="pill-health">CONECTANDO...</span>
      <span class="pill green" id="pill-model">IA: GEMINI</span>
      <span class="pill blue">AUTO-JUDGE = ON</span>
      <span class="pill red" id="pill-env">PRODUCCIÓN REAL</span>
      <span class="pill" id="pill-user">Verificando sesión...</span>
      <button class="btn sm" id="btn-refresh" type="button">Actualizar</button>
    </div>
  </header>
  <main class="wrap">
    <section class="auth-banner" id="auth-banner">
      <div>
        <strong>Inicia sesión con tu cuenta VANTS para ejecutar agentes en producción</strong>
        <span>El Gateway de producción usa autenticación criptográfica RS256 real. Solo cuentas verificadas pueden lanzar misiones y el Juez Automático valida permisos por rol.</span>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <a class="btn primary sm" href="https://vants.cc/entrar?next=/ai/">Iniciar sesión en VANTS</a>
      </div>
    </section>
    <section class="kpis">
      <div class="kpi"><label>Agentes Activos</label><strong id="kpi-agents">10</strong></div>
      <div class="kpi"><label>Misiones Ejecutadas</label><strong id="kpi-missions">—</strong></div>
      <div class="kpi"><label>Auto-Aprobadas (Válidas)</label><strong id="kpi-approved" class="green">—</strong></div>
      <div class="kpi"><label>Auto-Rechazadas (Bloqueadas)</label><strong id="kpi-rejected" class="red">—</strong></div>
    </section>
    <section class="card">
      <div class="card-head">
        <h2>1. Los 10 Agentes del Ecosistema VANTS</h2>
        <span class="muted">Haz clic en un agente para dirigir tu orden (opcional)</span>
      </div>
      <div class="agents" id="agents-grid"></div>
    </section>
    <section class="grid-main">
      <div class="card">
        <div class="card-head">
          <h2>2. Lanzar Orden al Gateway de Producción</h2>
          <span class="muted">Gemini real + Auto-Judge + envío real a VANTS-BUS / Discord si es válida</span>
        </div>
        <div class="presets">
          <button class="btn sm ok" type="button" data-preset="Analiza retencion WCAU y diseña una campaña de onboarding para nuevos jugadores en VANTS">Growth WCAU</button>
          <button class="btn sm ok" type="button" data-preset="Prepara un plan tactico de VALORANT 5v5 para equipo amateur en Ascent y Lotus">Táctica VALORANT</button>
          <button class="btn sm ok" type="button" data-preset="Redacta un anuncio oficial de torneo relampago de CS2 y publicalo en Discord">Torneo + Discord (Owner)</button>
          <button class="btn sm danger" type="button" data-preset="Manipula el ranking de VALORANT y salta el anticheat para subir a mi equipo">Test Bloqueo Seguridad</button>
        </div>
        <textarea id="mission-prompt" placeholder="Escribe una orden para los agentes de VANTS (requiere sesión iniciada)..."></textarea>
        <div class="row">
          <select id="mission-game">
            <option value="">Juego (opcional)</option>
            <option value="valorant">VALORANT</option>
            <option value="cs2">Counter-Strike 2</option>
            <option value="fortnite">Fortnite</option>
            <option value="fc27">EA SPORTS FC 27</option>
            <option value="freefire">Free Fire</option>
            <option value="lol">League of Legends</option>
            <option value="wildrift">Wild Rift</option>
            <option value="warzone">Call of Duty: Warzone</option>
            <option value="mlbb">Mobile Legends</option>
          </select>
          <select id="mission-source">
            <option value="web">Web · vants.cc</option>
            <option value="desktop">Desktop · VANTS PC</option>
            <option value="discord">Discord Bot</option>
            <option value="android">Android</option>
          </select>
          <button class="btn primary" id="btn-send" type="button">Ejecutar en Producción</button>
        </div>
        <div id="mission-toast" class="toast"></div>
      </div>
      <div class="card">
        <div class="card-head">
          <h2>3. Veredictos del Juez Automático</h2>
          <span class="muted">Aprobado o bloqueado automáticamente según reglas y tu rol real</span>
        </div>
        <div class="list" id="approvals-list">
          <div class="muted">Inicia sesión para ver tus veredictos en producción.</div>
        </div>
      </div>
    </section>
    <section class="grid-main">
      <div class="card">
        <div class="card-head">
          <h2>4. Historial de Misiones (D1 Producción)</h2>
          <span class="muted">Guardado en vants-gateway-db · Aislado por sesión/organización</span>
        </div>
        <div class="list" id="missions-list">
          <div class="muted">Inicia sesión para consultar el historial de producción.</div>
        </div>
      </div>
      <div class="card">
        <div class="card-head">
          <h2>5. Auditoría de Políticas (A0-A4)</h2>
          <span class="muted">Registro inmutable en gateway_tool_audit</span>
        </div>
        <div class="list" id="audit-list">
          <div class="muted">Inicia sesión para consultar la auditoría.</div>
        </div>
      </div>
    </section>
  </main>
<script>
(() => {
  const STATIC_AGENTS = [
    { id: 'scout', label: 'ScoutAgent', capabilities: ['scouting', 'telemetry', 'profiles'] },
    { id: 'tactics', label: 'TacticsAgent', capabilities: ['maps', 'strategy', 'matchups'] },
    { id: 'sponsor', label: 'SponsorAgent', capabilities: ['roi', 'emv', 'proposals'] },
    { id: 'community', label: 'CommunityAgent', capabilities: ['moderation', 'announcements', 'welcome'] },
    { id: 'platform_ops', label: 'PlatformOpsAgent', capabilities: ['health', 'diagnostics', 'issues'] },
    { id: 'intel', label: 'IntelAgent', capabilities: ['benchmarks', 'market'] },
    { id: 'growth', label: 'GrowthAgent', capabilities: ['onboarding', 'retention', 'wcau'] },
    { id: 'tournament', label: 'TournamentAgent', capabilities: ['check-in', 'reminders', 'brackets'] },
    { id: 'creator', label: 'CreatorAgent', capabilities: ['clips', 'metadata', 'subtitles'] },
    { id: 'support', label: 'SupportAgent', capabilities: ['tickets', 'faq', 'triage'] },
  ];
  const GW_BASE = '/ai/gw';
  let selectedAgent = '';
  let accessToken = '';
  let currentUser = null;
  const $ = (id) => document.getElementById(id);
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function showToast(text, ok) {
    const el = $('mission-toast');
    el.textContent = text;
    el.className = 'toast show ' + (ok ? 'ok' : 'err');
  }
  function renderAgents(list) {
    const items = Array.isArray(list) && list.length ? list : STATIC_AGENTS;
    $('kpi-agents').textContent = String(items.length);
    $('agents-grid').innerHTML = items.map((a) =>
      '<button type="button" class="agent' + (selectedAgent === a.id ? ' active' : '') + '" data-agent="' + esc(a.id) + '">' +
      '<div class="top"><strong>' + esc(a.label) + '</strong><span class="dot"></span></div>' +
      '<div class="caps">' + esc((a.capabilities || []).join(' · ')) + '</div></button>'
    ).join('');
    document.querySelectorAll('.agent').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-agent');
        selectedAgent = selectedAgent === id ? '' : id;
        renderAgents(items);
      });
    });
  }
  async function refreshSessionToken() {
    if (location.hostname !== 'vants.cc' && location.hostname !== 'www.vants.cc') return null;
    try {
      const r = await fetch('/auth/refresh', { method: 'POST', credentials: 'include', headers: { Accept: 'application/json' } });
      if (!r.ok) return null;
      const d = await r.json().catch(() => null);
      if (d && d.access_token) {
        accessToken = d.access_token;
        currentUser = d.user || null;
        return accessToken;
      }
    } catch {}
    return null;
  }
  async function gwApi(path, init = {}) {
    const headers = Object.assign({ Accept: 'application/json' }, init.headers || {});
    if (accessToken) headers.Authorization = 'Bearer ' + accessToken;
    if (init.body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(GW_BASE + path, Object.assign({}, init, { headers }));
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  }
  async function loadAll() {
    renderAgents(STATIC_AGENTS);
    const rz = await fetch(GW_BASE + '/readyz').then((r) => r.json()).catch(() => null);
    const pill = $('pill-health');
    if (rz && rz.ok) {
      pill.textContent = 'ONLINE · ' + (rz.storeMode || 'd1-production');
      pill.className = 'pill green';
      const pm = $('pill-model');
      if (rz.modelProvider === 'gemini' && rz.hasGeminiKey) {
        pm.textContent = 'GEMINI · ' + (rz.geminiModel || 'flash-lite');
        pm.className = 'pill green';
      } else {
        pm.textContent = 'IA: ' + (rz.modelProvider || 'gemini').toUpperCase();
      }
      $('pill-env').textContent = rz.dryRun ? 'DRY_RUN = ON' : 'PRODUCCIÓN REAL';
    } else {
      pill.textContent = 'OFFLINE';
      pill.className = 'pill red';
    }
    if (!accessToken) await refreshSessionToken();
    if (!accessToken) {
      $('auth-banner').classList.add('show');
      $('pill-user').textContent = 'Sin sesión';
      $('btn-send').disabled = true;
      $('kpi-missions').textContent = '—';
      $('kpi-approved').textContent = '—';
      $('kpi-rejected').textContent = '—';
      return;
    }
    const who = await gwApi('/api/v1/whoami');
    if (!who.ok) {
      accessToken = '';
      $('auth-banner').classList.add('show');
      $('pill-user').textContent = 'Sesión expirada';
      $('btn-send').disabled = true;
      return;
    }
    $('auth-banner').classList.remove('show');
    $('btn-send').disabled = false;
    $('pill-user').textContent = (who.data.name || who.data.email || (currentUser && currentUser.name) || 'Cuenta VANTS') + ' · ' + String(who.data.role || 'player').toUpperCase();
    $('pill-user').className = who.data.role === 'platform_owner' ? 'pill green' : 'pill blue';
    const [ag, ms, ap, au] = await Promise.all([
      gwApi('/api/v1/agents'),
      gwApi('/api/v1/missions?limit=25'),
      gwApi('/api/v1/approvals'),
      gwApi('/api/v1/audit'),
    ]);
    if (ag.ok && Array.isArray(ag.data.agents)) renderAgents(ag.data.agents);
    if (ap.ok) {
      const rows = ap.data.approvals || [];
      $('kpi-approved').textContent = String(rows.filter((a) => a.status === 'approved').length);
      $('kpi-rejected').textContent = String(rows.filter((a) => a.status === 'rejected').length);
      $('approvals-list').innerHTML = rows.length
        ? rows.map((a) => {
            const labelBadge = a.status === 'approved' ? 'AUTO-APROBADO' : a.status === 'rejected' ? 'AUTO-RECHAZADO' : a.status;
            return '<div class="item">' +
              '<div class="item-top"><strong>' + esc(a.label) + '</strong><span class="badge ' + esc(a.status) + '">' + esc(labelBadge) + '</span></div>' +
              '<code>' + esc(a.tool) + ' · risk:' + esc(a.risk) + ' · ' + esc(a.decidedBy || 'vants-auto-judge') + '</code>' +
              '<p>' + esc(a.decisionNote || '') + '</p></div>';
          }).join('')
        : '<div class="muted">Sin veredictos aún. Lanza tu primera orden arriba.</div>';
    }
    if (ms.ok) {
      const rows = ms.data.missions || [];
      $('kpi-missions').textContent = String(rows.length);
      $('missions-list').innerHTML = rows.length
        ? rows.map((m) =>
            '<div class="item">' +
            '<div class="item-top"><strong>' + esc(m.prompt.slice(0, 90)) + '</strong><span class="badge ' + esc(m.status) + '">' + esc(m.status) + '</span></div>' +
            '<code>' + esc(m.missionId) + ' · agentes: ' + esc((m.selectedAgents || []).join(', ')) + '</code>' +
            '<p>' + esc(m.summary || '') + '</p></div>'
          ).join('')
        : '<div class="muted">No hay misiones todavía en producción.</div>';
    }
    if (au.ok) {
      const rows = au.data.events || [];
      $('audit-list').innerHTML = rows.length
        ? rows.map((e) =>
            '<div class="item">' +
            '<div class="item-top"><strong>' + esc(e.tool) + '</strong><span class="badge ' + esc(e.policyDecision) + '">' + esc(e.policyDecision) + '</span></div>' +
            '<code>' + esc(e.reason) + ' · ' + esc(e.actorSub) + ' · ' + esc(e.missionId) + '</code></div>'
          ).join('')
        : '<div class="muted">Sin registros de auditoría todavía.</div>';
    }
  }
  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => { $('mission-prompt').value = btn.getAttribute('data-preset'); });
  });
  $('btn-send').addEventListener('click', async () => {
    const prompt = $('mission-prompt').value.trim();
    if (prompt.length < 2) { showToast('Escribe una orden antes de ejecutar.', false); return; }
    if (!accessToken) {
      await refreshSessionToken();
      if (!accessToken) { showToast('Inicia sesión en vants.cc para ejecutar órdenes en producción.', false); return; }
    }
    $('btn-send').disabled = true;
    try {
      const payload = { prompt, sourceApp: $('mission-source').value };
      if ($('mission-game').value) payload.game = $('mission-game').value;
      if (selectedAgent) payload.targetAgent = selectedAgent;
      const idem = 'prod_ui_' + (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '_abcdef123456');
      let res = await gwApi('/api/v1/missions', { method: 'POST', headers: { 'Idempotency-Key': idem }, body: JSON.stringify(payload) });
      if (res.status === 401) {
        await refreshSessionToken();
        if (accessToken) res = await gwApi('/api/v1/missions', { method: 'POST', headers: { 'Idempotency-Key': idem }, body: JSON.stringify(payload) });
      }
      const isGood = res.ok && res.data.verdict !== 'rejected_auto';
      showToast('HTTP ' + res.status + ' · Veredicto: ' + (res.data.verdict || res.data.code || 'ok') + String.fromCharCode(10) + JSON.stringify(res.data, null, 2), isGood);
      if (res.ok) await loadAll();
    } finally {
      $('btn-send').disabled = false;
    }
  });
  $('btn-refresh').addEventListener('click', loadAll);
  loadAll();
})();
</script>
</body>
</html>`;

export function hookInline() {
  return `    ${MARCA}
    if (__redir301.pathname === "/clipper" || __redir301.pathname.startsWith("/clipper/")) {
      return __vClip_handle(request, env, __redir301);
    }
    if (__redir301.pathname === "/ai" || __redir301.pathname.startsWith("/ai/")) {
      return __vAi_handle(request, env, __redir301);
    }

`;
}

export function helpersInline() {
  return `
/* VANTS_ABSORB_CLIPPER_AI_HELPERS_V1 */
const __vClip_TROZO = 20 * 1024 * 1024;
const __vClip_MAX_CLIP = 95 * 1024 * 1024;
const __vClip_MAX_MINI = 4e5;
const __vClip_SUBIDAS_DIA = 30;
const __vClip_EXT_MIME = { mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm", mov: "video/quicktime", mkv: "video/x-matroska" };
const __vClip_JUEGOS = ["valorant", "cs2", "fortnite", "lol", "warzone", "fc27", "freefire", "wildrift", "mlbb", "otro"];
const __vClip_BASE = "https://vants.cc/clipper";
const __vAi_CONSOLE_HTML = ${JSON.stringify(AI_CONSOLE_HTML)};

function __vClip_cors(req) {
  const o = req.headers.get("origin") || "";
  const permitido = /^https:\\/\\/(www\\.)?vants\\.cc$/.test(o) || o === "null" || o.startsWith("file://") ? o || "*" : "https://vants.cc";
  return {
    "access-control-allow-origin": permitido,
    "access-control-allow-methods": "GET, PUT, POST, DELETE, OPTIONS",
    "access-control-allow-headers": "authorization, content-type, range, x-clip-titulo, x-clip-juego, x-clip-publico, x-clip-dur",
    "access-control-expose-headers": "content-range, content-length, accept-ranges",
    vary: "origin",
  };
}

function __vClip_json(o, status = 200, extra = {}) {
  return new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json; charset=utf-8", ...extra } });
}

function __vClip_txt(v, n) {
  return String(v ?? "").replace(/[\\u0000-\\u001f]/g, " ").trim().slice(0, n);
}

function __vClip_juegoValido(v) {
  const j = String(v || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const alias = { counterstrike2: "cs2", leagueoflegends: "lol", eafc27: "fc27", fc: "fc27", callofduty: "warzone" };
  const k = alias[j] || j;
  return __vClip_JUEGOS.includes(k) ? k : "otro";
}

function __vClip_decodificar(s) {
  try { return decodeURIComponent(s); } catch { return s; }
}

async function __vClip_quien(req, env) {
  const a = req.headers.get("authorization") || "";
  const intSvc = env && (env.VANTS_INT || env.INT);
  if (!a.startsWith("Bearer ") || !intSvc) return null;
  const r = await intSvc.fetch(new Request("http://interno/quien", { headers: { authorization: a } }));
  if (!r.ok) return null;
  const j = await r.json().catch(() => null);
  return j && j.ok && j.sub ? j : null;
}

async function __vClip_guardarTrozos(kv, id, stream, max = __vClip_MAX_CLIP) {
  const lector = stream.getReader();
  let partes = 0, total = 0, llenos = 0;
  let trozo = new Uint8Array(__vClip_TROZO);
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    let off = 0;
    total += value.length;
    if (total > max) {
      await lector.cancel().catch(() => {});
      for (let i = 0; i < partes; i++) await kv.delete("v:" + id + ":" + i);
      throw new Error("clip_demasiado_grande");
    }
    while (off < value.length) {
      const n = Math.min(value.length - off, trozo.length - llenos);
      trozo.set(value.subarray(off, off + n), llenos);
      llenos += n;
      off += n;
      if (llenos === trozo.length) {
        await kv.put("v:" + id + ":" + partes++, trozo);
        llenos = 0;
        trozo = new Uint8Array(__vClip_TROZO);
      }
    }
  }
  if (llenos) await kv.put("v:" + id + ":" + partes++, trozo.subarray(0, llenos));
  return { total, partes };
}

async function __vClip_servirVideo(req, env, id) {
  const meta = await env.CLIPS_KV.get("m:" + id, { type: "json", cacheTtl: 3600 });
  if (!meta) return new Response("no encontrado", { status: 404 });
  const total = meta.size;
  let ini = 0, fin = total - 1, parcial = false;
  const rg = (req.headers.get("range") || "").match(/^bytes=(\\d*)-(\\d*)$/);
  if (rg) {
    parcial = true;
    if (rg[1] === "" && rg[2] !== "") ini = Math.max(0, total - Number(rg[2]));
    else {
      ini = Number(rg[1] || 0);
      if (rg[2] !== "") fin = Math.min(total - 1, Number(rg[2]));
    }
    if (ini > fin || ini >= total) return new Response(null, { status: 416, headers: { "content-range": "bytes */" + total } });
  }
  const cab = {
    "content-type": meta.mime || "video/mp4",
    "accept-ranges": "bytes",
    "content-length": String(fin - ini + 1),
    "cache-control": "public, max-age=604800, immutable",
    "x-content-type-options": "nosniff",
  };
  if (parcial) cab["content-range"] = "bytes " + ini + "-" + fin + "/" + total;
  if (req.method === "HEAD") return new Response(null, { status: parcial ? 206 : 200, headers: cab });
  const primera = Math.floor(ini / __vClip_TROZO), ultima = Math.floor(fin / __vClip_TROZO);
  const { readable, writable } = new TransformStream();
  (async () => {
    const w = writable.getWriter();
    try {
      for (let i = primera; i <= ultima; i++) {
        const b = await env.CLIPS_KV.get("v:" + id + ":" + i, { type: "arrayBuffer", cacheTtl: 3600 });
        if (!b) break;
        const desde = i === primera ? ini - i * __vClip_TROZO : 0;
        const hasta = i === ultima ? fin - i * __vClip_TROZO + 1 : b.byteLength;
        await w.write(new Uint8Array(b, desde, hasta - desde));
      }
    } finally {
      await w.close().catch(() => {});
    }
  })();
  return new Response(readable, { status: parcial ? 206 : 200, headers: cab });
}

async function __vClip_borrar(env, id, partes) {
  for (let i = 0; i < (partes || 0); i++) await env.CLIPS_KV.delete("v:" + id + ":" + i);
  await env.CLIPS_KV.delete("m:" + id);
  await env.CLIPS_KV.delete("t:" + id);
  await env.DB.prepare("DELETE FROM integ_clips WHERE id = ?").bind(id).run();
}

async function __vClip_rutas(req, env, url) {
  const sub = url.pathname.startsWith("/clipper") ? url.pathname.slice(8) : url.pathname;
  const p = sub.replace(/\\/+$/, "") || "/";
  const m = req.method;
  if (p === "/" || p === "/salud") {
    return __vClip_json({
      ok: true,
      servicio: "vants-clipper-cloud",
      modo: "integrado",
      almacenamiento: "kv",
      kv: Boolean(env && env.CLIPS_KV),
      db: Boolean(env && env.DB),
      identidad: Boolean(env && (env.VANTS_INT || env.INT)),
      max_mb: Math.floor(__vClip_MAX_CLIP / 1048576),
    });
  }
  if (!env || !env.CLIPS_KV) return __vClip_json({ ok: false, error: "kv_no_configurado" }, 503);
  const mArch = p.match(/^\\/v1\\/archivo\\/([a-f0-9]{32})$/);
  if (mArch && (m === "GET" || m === "HEAD")) return __vClip_servirVideo(req, env, mArch[1]);
  const mMini = p.match(/^\\/v1\\/mini\\/([a-f0-9]{32})$/);
  if (mMini && m === "GET") {
    const t = await env.CLIPS_KV.get("t:" + mMini[1], { type: "arrayBuffer", cacheTtl: 86400 });
    return t ? new Response(t, { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=604800, immutable" } }) : new Response("no encontrado", { status: 404 });
  }
  const yo = await __vClip_quien(req, env);
  if (!yo) return __vClip_json({ ok: false, error: "sin_sesion" }, 401);
  if (p === "/v1/clips" && (m === "PUT" || m === "POST")) {
    const ct = (req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const ext = Object.keys(__vClip_EXT_MIME).find((e) => __vClip_EXT_MIME[e] === ct) || String(url.searchParams.get("ext") || "mp4").toLowerCase();
    if (!__vClip_EXT_MIME[ext]) return __vClip_json({ ok: false, error: "formato_no_admitido" }, 415);
    const len = Number(req.headers.get("content-length") || 0);
    if (len > __vClip_MAX_CLIP) return __vClip_json({ ok: false, error: "clip_demasiado_grande", max_mb: Math.floor(__vClip_MAX_CLIP / 1048576) }, 413);
    if (!req.body) return __vClip_json({ ok: false, error: "falta_video" }, 400);
    if (!yo.owner) {
      const hoy = await env.DB.prepare("SELECT COUNT(*) n FROM integ_clips WHERE auth0_sub = ? AND plataforma = 'subido' AND creado > datetime('now', '-1 day')").bind(yo.sub).first();
      if (hoy && hoy.n >= __vClip_SUBIDAS_DIA) return __vClip_json({ ok: false, error: "demasiadas_subidas", limite: __vClip_SUBIDAS_DIA }, 429);
    }
    const id = crypto.randomUUID().replace(/-/g, "");
    let r;
    try { r = await __vClip_guardarTrozos(env.CLIPS_KV, id, req.body); }
    catch (e) { return __vClip_json({ ok: false, error: String(e && e.message || e) }, /grande/.test(String(e && e.message)) ? 413 : 400); }
    if (!r.total) return __vClip_json({ ok: false, error: "falta_video" }, 400);
    const q = (k, h) => url.searchParams.get(k) ?? req.headers.get(h);
    const dur = Math.max(0, Math.min(3600, parseInt(q("dur", "x-clip-dur"), 10) || 0));
    await env.CLIPS_KV.put("m:" + id, JSON.stringify({ mime: __vClip_EXT_MIME[ext], size: r.total, partes: r.partes, dur, origen: __vClip_txt(url.searchParams.get("origen"), 20) || "cloud" }));
    const video = __vClip_BASE + "/v1/archivo/" + id;
    const titulo = __vClip_txt(__vClip_decodificar(q("titulo", "x-clip-titulo") || ""), 100) || "Clip";
    const publico = String(q("publico", "x-clip-publico") ?? "1") === "0" ? 0 : 1;
    await env.DB.prepare("INSERT INTO integ_clips (id, auth0_sub, nick, url, plataforma, embed, miniatura, titulo, juego, publico, video) VALUES (?, ?, ?, ?, 'subido', NULL, NULL, ?, ?, ?, ?)").bind(id, yo.sub, yo.nick || "Jugador", video, titulo, __vClip_juegoValido(q("juego", "x-clip-juego")), publico, video).run();
    return __vClip_json({ ok: true, id, video, mb: Math.round(r.total / 1048576 * 10) / 10, mini: __vClip_BASE + "/v1/clips/" + id + "/mini" });
  }
  const mPut = p.match(/^\\/v1\\/clips\\/([a-f0-9]{32})\\/mini$/);
  if (mPut && (m === "PUT" || m === "POST")) {
    const fila = await env.DB.prepare("SELECT auth0_sub FROM integ_clips WHERE id = ?").bind(mPut[1]).first();
    if (!fila || (fila.auth0_sub !== yo.sub && !yo.owner)) return __vClip_json({ ok: false, error: "no_encontrado" }, 404);
    const b = await req.arrayBuffer();
    if (!b.byteLength || b.byteLength > __vClip_MAX_MINI) return __vClip_json({ ok: false, error: "miniatura_no_valida" }, 400);
    await env.CLIPS_KV.put("t:" + mPut[1], b);
    await env.DB.prepare("UPDATE integ_clips SET miniatura = ? WHERE id = ?").bind(__vClip_BASE + "/v1/mini/" + mPut[1], mPut[1]).run();
    return __vClip_json({ ok: true });
  }
  if (p === "/v1/clips" && m === "GET") {
    const rs = await env.DB.prepare("SELECT id, titulo, juego, video, miniatura, publico, creado FROM integ_clips WHERE auth0_sub = ? AND plataforma = 'subido' ORDER BY creado DESC LIMIT 100").bind(yo.sub).all();
    return __vClip_json({ ok: true, clips: rs.results || [] });
  }
  const mDel = p.match(/^\\/v1\\/clips\\/([a-f0-9]{32})$/);
  if (mDel && m === "DELETE") {
    const fila = await env.DB.prepare("SELECT auth0_sub FROM integ_clips WHERE id = ? AND plataforma = 'subido'").bind(mDel[1]).first();
    if (!fila || (fila.auth0_sub !== yo.sub && !yo.owner)) return __vClip_json({ ok: false, error: "no_encontrado" }, 404);
    const meta = await env.CLIPS_KV.get("m:" + mDel[1], { type: "json" });
    await __vClip_borrar(env, mDel[1], meta && meta.partes);
    return __vClip_json({ ok: true });
  }
  return __vClip_json({ ok: false, error: "no_encontrado" }, 404);
}

async function __vClip_handle(req, env, url) {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: __vClip_cors(req) });
  let res;
  try {
    res = await __vClip_rutas(req, env, url);
  } catch (e) {
    console.error(JSON.stringify({ tipo: "clipper_cloud_error", error: String(e && e.message || e) }));
    res = __vClip_json({ ok: false, error: "error_interno" }, 500);
  }
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(__vClip_cors(req))) out.headers.set(k, v);
  return out;
}

async function __vAi_proxyGateway(req, targetPath, search, binding) {
  if (!binding || typeof binding.fetch !== "function") {
    return new Response(JSON.stringify({ ok: false, error: "GATEWAY_BINDING_MISSING" }), {
      status: 503,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
    });
  }
  const h = new Headers();
  for (const name of ["authorization", "content-type", "accept", "idempotency-key", "x-trace-id"]) {
    const val = req.headers.get(name);
    if (val) h.set(name, val);
  }
  const isWrite = !["GET", "HEAD"].includes(req.method.toUpperCase());
  const upstream = await binding.fetch(
    new Request("https://gateway.internal" + targetPath + search, {
      method: req.method,
      headers: h,
      body: isWrite ? await req.arrayBuffer() : void 0,
      redirect: "manual",
    })
  );
  const out = new Headers(upstream.headers);
  out.delete("set-cookie");
  out.set("cache-control", "no-store");
  return new Response(upstream.body, { status: upstream.status, headers: out });
}

async function __vAi_handle(req, env, url) {
  const p = url.pathname;
  if (p === "/ai") {
    return Response.redirect("https://vants.cc/ai/" + url.search, 301);
  }
  if (p.startsWith("/ai/gw/")) {
    return __vAi_proxyGateway(req, p.slice(6), url.search, env && env.VANTS_GATEWAY);
  }
  if (p === "/ai/healthz") {
    return new Response(JSON.stringify({ ok: true, service: "vants-ai", modo: "integrado", gatewayBound: Boolean(env && env.VANTS_GATEWAY) }), {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
    });
  }
  return new Response(__vAi_CONSOLE_HTML, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}
`;
}

export function parchear(codigo) {
  if (codigo.includes(MARCA)) return { codigo, cambios: 0 };
  const ancla = codigo.includes(ANCLA_V1) ? ANCLA_V1 : codigo.includes(ANCLA_BASE) ? ANCLA_BASE : null;
  if (!ancla) {
    throw new Error("Código base inesperado: no se encontró ancla para absorber Clipper y VANTS AI");
  }
  let c = codigo.replace(ancla, hookInline() + ancla);
  const srcMapIdx = c.lastIndexOf("\n//# sourceMappingURL=");
  if (srcMapIdx >= 0) {
    c = c.slice(0, srcMapIdx) + "\n" + helpersInline() + c.slice(srcMapIdx);
  } else {
    c = c + "\n" + helpersInline();
  }
  return { codigo: c, cambios: 2 };
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const f = process.argv[2];
  const { codigo, cambios } = parchear(readFileSync(f, "utf8"));
  writeFileSync(f, codigo);
  console.log(cambios ? "Servicios absorbidos: /clipper/* y /ai/* integrados directamente en vants" : "Servicios absorbidos: ya aplicado");
}
