import test from "node:test";
import assert from "node:assert/strict";
import {
  buildChannelUrl,
  buildEmbedUrl,
  filterChannelsByPlatform,
  findPlayerLiveStreams,
  formatLiveAlertSummary,
  mergeLiveChannels,
  normalizeChannelHandle,
} from "../client/src/lib/liveStreams";

test("normalizeChannelHandle limpia URLs, @ y espacios de Twitch y Kick", () => {
  assert.equal(normalizeChannelHandle("https://www.twitch.tv/FeisReal/"), "feisreal");
  assert.equal(normalizeChannelHandle("https://kick.com/Xazzyn?ref=vants"), "xazzyn");
  assert.equal(normalizeChannelHandle("@FosstLive"), "fosstlive");
  assert.equal(normalizeChannelHandle("  feisreal  "), "feisreal");
  assert.equal(normalizeChannelHandle(""), "");
});

test("buildChannelUrl y buildEmbedUrl generan enlaces externos y reproductor embebido para Twitch y Kick", () => {
  assert.equal(buildChannelUrl("twitch", "FeisReal"), "https://www.twitch.tv/feisreal");
  assert.equal(buildChannelUrl("kick", "FeisReal"), "https://kick.com/feisreal");

  const twEmbed = buildEmbedUrl("twitch", "feisreal", "localhost");
  assert.ok(twEmbed.startsWith("https://player.twitch.tv/?channel=feisreal"));
  assert.ok(twEmbed.includes("parent=localhost"));
  assert.ok(twEmbed.includes("autoplay=true"));

  const kickEmbed = buildEmbedUrl("kick", "feisreal", "localhost");
  assert.equal(kickEmbed, "https://player.kick.com/feisreal?autoplay=true");
});

test("mergeLiveChannels combina Twitch y Kick, deduplica y ordena los directos en vivo primero", () => {
  const merged = mergeLiveChannels(
    [
      {
        plataforma: "kick",
        canal: "xazzyn",
        nombre: "Xazzyn",
        en_vivo: true,
        titulo: "Ranked VALORANT LATAM",
        juego: "VALORANT",
        espectadores: 120,
        miniatura: null,
        url: "https://kick.com/xazzyn",
      },
      {
        plataforma: "twitch",
        canal: "feisreal",
        nombre: "Feiss",
        en_vivo: false,
        titulo: null,
        juego: null,
        espectadores: null,
        miniatura: null,
        url: "https://www.twitch.tv/feisreal",
      },
    ],
    [
      {
        canal: "feisreal",
        canalNombre: "FeisReal",
        perfil: "https://cdn.example/feiss.png",
        titulo: "VANTS Ranked en vivo",
        juego: "VALORANT",
        vistas: 245,
        inicio: "2026-11-28T20:00:00Z",
        idioma: "es",
        mini: "https://cdn.example/mini.jpg",
      },
    ],
  );

  assert.equal(merged.length, 2);
  assert.equal(merged[0].plataforma, "twitch");
  assert.equal(merged[0].canal, "feisreal");
  assert.equal(merged[0].enVivo, true);
  assert.equal(merged[0].espectadores, 245);
  assert.equal(merged[1].plataforma, "kick");
  assert.equal(merged[1].canal, "xazzyn");
  assert.equal(merged[1].enVivo, true);

  assert.equal(filterChannelsByPlatform(merged, "kick").length, 1);
  assert.equal(filterChannelsByPlatform(merged, "twitch").length, 1);
  assert.equal(filterChannelsByPlatform(merged, "todos").length, 2);
});

test("findPlayerLiveStreams detecta si el jugador del perfil público está en vivo por cuenta, red o nick", () => {
  const catalog = mergeLiveChannels([
    {
      plataforma: "kick",
      canal: "feiss_kick",
      nombre: "Feiss",
      en_vivo: true,
      titulo: "Scrim VANTS",
      juego: "VALORANT",
      espectadores: 88,
      miniatura: null,
      url: "https://kick.com/feiss_kick",
    },
    {
      plataforma: "twitch",
      canal: "otrocanal",
      nombre: "Otro",
      en_vivo: false,
      titulo: null,
      juego: null,
      espectadores: null,
      miniatura: null,
      url: "https://www.twitch.tv/otrocanal",
    },
  ]);

  const byCuenta = findPlayerLiveStreams(
    { nick: "FEISS", cuentas: [{ plataforma: "kick", handle: "https://kick.com/feiss_kick" }] },
    catalog,
  );
  assert.equal(byCuenta.length, 1);
  assert.equal(byCuenta[0].plataforma, "kick");

  const offlineMatch = findPlayerLiveStreams(
    { nick: "Otro", cuentas: [{ plataforma: "twitch", handle: "otrocanal" }] },
    catalog,
  );
  assert.equal(offlineMatch.length, 0);

  assert.equal(formatLiveAlertSummary(byCuenta), "Feiss está en vivo en Kick");
});
