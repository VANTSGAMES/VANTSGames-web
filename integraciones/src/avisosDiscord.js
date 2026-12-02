// VANTS · Integraciones · avisos a Discord desde la web
// -----------------------------------------------------------------------------
// Cuando alguien publica un clip PÚBLICO en vants.cc (por enlace o subiendo el
// vídeo), el bot de VANTS lo anuncia en el canal configurado para la categoría
// «clips» (tabla discord_channels, la misma que usa /vants canal del bot).
// Best-effort: si Discord falla o no hay canal, el clip se guarda igual.

const API = 'https://discord.com/api/v10';
const WEB = 'https://vants.cc';
const JUEGOS = {
  valorant: 'VALORANT', cs2: 'Counter-Strike 2', fortnite: 'Fortnite', fc27: 'EA SPORTS FC', smash: 'Smash',
  warzone: 'Warzone', freefire: 'Free Fire', lol: 'League of Legends', wildrift: 'Wild Rift', mlbb: 'Mobile Legends', clashroyale: 'Clash Royale',
};
const PLATAFORMAS = { subido: 'Subido a VANTS', twitch: 'Twitch', kick: 'Kick', youtube: 'YouTube', faceit: 'FACEIT', medal: 'Medal', tiktok: 'TikTok' };

const corto = (s, n) => { const t = String(s ?? '').replace(/@(everyone|here)/gi, '@​$1').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };

// Construye el mensaje (puro, sin red): fácil de probar.
export function mensajeClip(clip, perfilUrl) {
  const juego = JUEGOS[clip.juego] || null;
  const embed = {
    title: '🎬 ' + corto(clip.titulo || 'Nuevo clip', 200),
    url: perfilUrl || clip.url,
    color: 0xeb459e,
    author: { name: corto(clip.nick || 'Jugador de VANTS', 80) },
    fields: [
      ...(juego ? [{ name: 'Juego', value: juego, inline: true }] : []),
      { name: 'Origen', value: PLATAFORMAS[clip.plataforma] || corto(clip.plataforma || 'Enlace', 40), inline: true },
    ],
    footer: { text: 'Clips · vants.cc' },
    timestamp: new Date().toISOString(),
  };
  if (clip.miniatura && /^https:\/\//.test(clip.miniatura)) embed.image = { url: clip.miniatura };
  const botones = [{ type: 2, style: 5, label: 'Ver clip', url: clip.url }];
  if (perfilUrl) botones.push({ type: 2, style: 5, label: 'Perfil en VANTS', url: perfilUrl });
  return { embeds: [embed], components: [{ type: 1, components: botones }], allowed_mentions: { parse: [] } };
}

export async function avisarClipDiscord(env, clip, { fetchImpl = fetch, pid = null } = {}) {
  if (!clip || !clip.publico) return { enviado: false, motivo: 'privado' };
  if (!env.DISCORD_BOT_TOKEN) return { enviado: false, motivo: 'falta_DISCORD_BOT_TOKEN' };
  const c = await env.DB.prepare("SELECT channel_id FROM discord_channels WHERE category = 'clips' LIMIT 1").first().catch(() => null);
  if (!c || !c.channel_id) return { enviado: false, motivo: 'sin_canal_clips' };
  const perfilUrl = pid ? WEB + '/u/' + encodeURIComponent(pid) : null;
  const r = await fetchImpl(API + '/channels/' + c.channel_id + '/messages', {
    method: 'POST',
    headers: { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN, 'content-type': 'application/json' },
    body: JSON.stringify(mensajeClip(clip, perfilUrl)),
    signal: AbortSignal.timeout(6000),
  });
  return { enviado: r.ok, status: r.status, canal: String(c.channel_id) };
}
