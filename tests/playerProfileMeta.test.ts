import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  COUNTRIES,
  DEFAULT_COUNTRY_CODE,
  formatJoinDateEs,
  getCountryInfo,
  getFlagImageUrl,
  normalizeCountryCode,
  resolvePlayerCountry,
  splitProfileAccountsAndSocials,
} from "../client/src/lib/playerProfileMeta";

test("normalizeCountryCode normaliza códigos ISO-2, locales y nombres", () => {
  assert.equal(normalizeCountryCode("ve"), "VE");
  assert.equal(normalizeCountryCode("es-CO"), "CO");
  assert.equal(normalizeCountryCode("es_MX"), "MX");
  assert.equal(normalizeCountryCode("Argentina"), "AR");
  assert.equal(normalizeCountryCode(""), null);
  assert.equal(normalizeCountryCode(null), null);
});

test("getCountryInfo devuelve país conocido y genera URL de bandera", () => {
  const ve = getCountryInfo("ve");
  assert.ok(ve);
  assert.equal(ve.code, "VE");
  assert.equal(ve.name, "Venezuela");
  assert.equal(getFlagImageUrl("VE", 40), "https://flagcdn.com/w40/ve.png");
  assert.ok(COUNTRIES.length >= 20, "Debe incluir catálogo amplio de países LATAM y globales");
});

test("resolvePlayerCountry prioriza API, luego locale del navegador y por defecto VE", () => {
  assert.equal(resolvePlayerCountry({ apiCountry: "cl", navigatorLocale: "es-MX" }), "CL");
  assert.equal(resolvePlayerCountry({ apiCountry: null, navigatorLocale: "es-CO" }), "CO");
  assert.equal(resolvePlayerCountry({ apiCountry: null, navigatorLocale: "en" }), DEFAULT_COUNTRY_CODE);
});

test("formatJoinDateEs formatea en español el día de ingreso a VANTS", () => {
  const formatted = formatJoinDateEs("2026-11-28T18:00:00Z");
  assert.ok(formatted, "Debe devolver fecha formateada");
  assert.ok(formatted.includes("2026"), "Debe incluir el año");
  assert.ok(/noviembre/i.test(formatted), "Debe incluir el mes en español");
  assert.equal(formatJoinDateEs("fecha-invalida"), null);
  assert.equal(formatJoinDateEs(null), null);
});

test("isValidBannerFile acepta imágenes locales del escritorio y rechaza otros tipos", async () => {
  const { isValidBannerFile } = await import("../client/src/lib/playerProfileMeta");
  assert.equal(isValidBannerFile({ type: "image/png", name: "banner.png" }), true);
  assert.equal(isValidBannerFile({ type: "image/webp", name: "banner.webp" }), true);
  assert.equal(isValidBannerFile({ type: "", name: "mi-fondo.jpg" }), true);
  assert.equal(isValidBannerFile({ type: "application/pdf", name: "doc.pdf" }), false);
  assert.equal(isValidBannerFile({ type: "", name: "script.exe" }), false);
});

test("resolveAvatarBadge prioriza vitrina #1, sello activo, fundador, conseguida y FOUNDER automático", async () => {
  const { resolveAvatarBadge, getGrantedBadges } = await import("../client/src/lib/playerProfileMeta");
  assert.equal(resolveAvatarBadge({ preferredBadge: "MEMBER", sello: "PRO", fundador: true }), "MEMBER");
  assert.equal(resolveAvatarBadge({ sello: "pro", fundador: true }), "PRO");
  assert.equal(resolveAvatarBadge({ sello: null, fundador: true }), "SOCIO");
  assert.equal(resolveAvatarBadge({ sello: null, fundador: false, conseguidas: ["MEMBER", "CREATOR"] }), "CREATOR");
  assert.equal(resolveAvatarBadge({ sello: null, fundador: false, conseguidas: [], registered: true }), "FOUNDER");

  const granted = getGrantedBadges({ apiBadges: ["STREAMER"], fundador: false, registered: true });
  assert.ok(granted.includes("FOUNDER"), "Todo jugador registrado recibe automáticamente FOUNDER");
  assert.ok(granted.includes("MEMBER"), "Todo jugador registrado recibe automáticamente MEMBER");
  assert.ok(granted.includes("STREAMER"), "Mantiene insignias conseguidas de la API");
});

test("isSyncableAccountPhoto acepta fotos HTTPS reales de cuenta y rechaza placeholders", async () => {
  const { isSyncableAccountPhoto } = await import("../client/src/lib/playerProfileMeta");
  assert.equal(isSyncableAccountPhoto("https://lh3.googleusercontent.com/a/ACg8oc-test=s96-c"), true);
  assert.equal(isSyncableAccountPhoto("https://static-cdn.jtvnw.net/user-default-pictures/test.png"), true);
  assert.equal(isSyncableAccountPhoto("https://cdn.auth0.com/avatars/fe.png"), false);
  assert.equal(isSyncableAccountPhoto("https://s.gravatar.com/avatar/abc"), false);
  assert.equal(isSyncableAccountPhoto("http://insecure.example.com/a.png"), false);
  assert.equal(isSyncableAccountPhoto(null), false);
});

test("resolveSyncedAvatar prioriza foto local guardada, foto del servidor y foto syncable para el jugador actual", async () => {
  const { resolveSyncedAvatar } = await import("../client/src/lib/playerProfileMeta");
  assert.equal(
    resolveSyncedAvatar({
      apiAvatar: "https://lh3.googleusercontent.com/server.jpg",
      isCurrentUser: true,
      savedAvatar: "data:image/png;base64,abc",
      accountPicture: "https://lh3.googleusercontent.com/session.jpg",
    }),
    "data:image/png;base64,abc",
  );
  assert.equal(
    resolveSyncedAvatar({
      apiAvatar: "https://lh3.googleusercontent.com/server.jpg",
      isCurrentUser: true,
      savedAvatar: null,
      accountPicture: "https://lh3.googleusercontent.com/session.jpg",
    }),
    "https://lh3.googleusercontent.com/server.jpg",
  );
  assert.equal(
    resolveSyncedAvatar({
      apiAvatar: null,
      isCurrentUser: true,
      savedAvatar: null,
      accountPicture: "https://lh3.googleusercontent.com/session.jpg",
    }),
    "https://lh3.googleusercontent.com/session.jpg",
  );
  assert.equal(
    resolveSyncedAvatar({
      apiAvatar: null,
      isCurrentUser: true,
      savedAvatar: null,
      accountPicture: "https://cdn.auth0.com/avatars/fe.png",
    }),
    null,
  );
  assert.equal(
    resolveSyncedAvatar({
      apiAvatar: null,
      isCurrentUser: false,
      savedAvatar: "data:image/png;base64,abc",
      accountPicture: "https://lh3.googleusercontent.com/session.jpg",
    }),
    null,
  );
});

test("mergeSalaAccounts unifica cuentas registradas y jugadores de plantillas en una sola lista sin duplicados", async () => {
  const { mergeSalaAccounts } = await import("../client/src/lib/playerProfileMeta");
  const merged = mergeSalaAccounts({
    accounts: [
      { pid: "u1", nick: "FEISS", avatar: "https://lh3.googleusercontent.com/feiss.jpg", fundador: true, xp: 1200, nivel: 10, elo: 2100, sello: "SOCIO" },
      { pid: "u2", nick: "Nova", avatar: null, fundador: false, xp: 300, nivel: null, elo: null },
    ],
    rosterPlayers: [
      { slug: "feiss", nombre: "FEISS", rol: "CEO", pais: "VE", gameSlug: "valorant", gameName: "VALORANT" },
      { slug: "fosst", nombre: "FOSST", rol: "Capitán", pais: null, gameSlug: "valorant", gameName: "VALORANT" },
      { slug: "xazzyn", nombre: "XAZZYN", rol: "Coach", pais: "Panama", gameSlug: "valorant", gameName: "VALORANT" },
    ],
    currentUser: {
      authenticated: true,
      sub: "u2",
      nick: "Nova",
      savedAvatar: null,
      accountPicture: "https://lh3.googleusercontent.com/nova.jpg",
    },
  });

  assert.equal(merged.length, 4, "No debe duplicar a FEISS al fusionar cuentas registradas y plantillas");
  const feiss = merged.find((x) => x.nick === "FEISS");
  assert.ok(feiss);
  assert.equal(feiss.href, "/u/u1");
  assert.equal(feiss.avatar, "https://lh3.googleusercontent.com/feiss.jpg");
  assert.equal(feiss.gameSlug, "valorant");

  const nova = merged.find((x) => x.nick === "Nova");
  assert.ok(nova);
  assert.equal(nova.avatar, "https://lh3.googleusercontent.com/nova.jpg");
  assert.equal(nova.sello, "FOUNDER", "Jugador registrado sin sello personalizado muestra FOUNDER automáticamente");

  const fosst = merged.find((x) => x.nick === "FOSST");
  assert.ok(fosst);
  assert.equal(fosst.href, "/jugadores/fosst");
  assert.equal(fosst.rol, "Capitán");
  assert.equal(fosst.sello, "FOUNDER");
});

test("mergeSalaAccounts deduplica por pid aunque el nick de la cuenta difiera del nombre de plantilla", async () => {
  const { mergeSalaAccounts } = await import("../client/src/lib/playerProfileMeta");
  const merged = mergeSalaAccounts({
    accounts: [
      { pid: "u1", nick: "FE1SS", avatar: null, fundador: true, xp: 2090, nivel: 1, elo: 234, sello: "SOCIO", alias: ["feispla", "feisreal"] },
    ],
    rosterPlayers: [
      { slug: "vants-feiss", nombre: "FEISS", rol: "CEO", pais: "VE", gameSlug: "valorant", gameName: "VALORANT", pid: "u1" },
    ],
  });

  assert.equal(merged.length, 1, "El jugador de plantilla vinculado al pid de una cuenta registrada no debe aparecer dos veces");
  const feiss = merged[0];
  assert.equal(feiss.nick, "FE1SS");
  assert.equal(feiss.href, "/u/u1");
  assert.equal(feiss.rol, "CEO", "La ficha conservada hereda el rol de la plantilla fusionada");
  assert.equal(feiss.pais, "VE");
  assert.equal(feiss.gameSlug, "valorant");
});

test("splitProfileAccountsAndSocials separa cuentas de juego y evita duplicar redes sociales", () => {
  const res = splitProfileAccountsAndSocials(
    [
      { plataforma: "discord", handle: "feispla", id: "1532612429295521930", url: "https://discord.com/users/1532612429295521930" },
      { plataforma: "steam", handle: "STEAM:674523", id: "76561199868674523", url: "https://steamcommunity.com/profiles/76561199868674523" },
      { plataforma: "twitch", handle: "vantsss" },
      { plataforma: "kick", handle: "feispla" },
      { plataforma: "faceit", handle: "FE1SS" },
      { plataforma: "discord", handle: "duplicado" },
    ],
    {
      twitch: "@feisplaa",
      youtube: "@feispla",
      x: "@feispla",
      tiktok: "@feispla",
      instagram: "@feispla",
    },
  );
  assert.deepEqual(
    res.cuentasJuego.map((c) => c.plataforma),
    ["discord", "steam", "faceit"],
  );
  assert.equal(res.cuentasJuego[0].url, "https://discord.com/users/1532612429295521930");
  assert.equal(res.cuentasJuego[1].url, "https://steamcommunity.com/profiles/76561199868674523");
  assert.deepEqual(
    res.redesSociales.map((r) => r.plataforma),
    ["twitch", "youtube", "x", "tiktok", "instagram", "kick"],
  );
  assert.equal(
    res.redesSociales.find((r) => r.plataforma === "twitch")?.valor,
    "@feisplaa",
    "La red configurada en perfil público tiene prioridad y no se duplica con la cuenta vinculada",
  );
});

test("Perfil y PerfilPublico muestran la insignia solo en el avatar y sin fila de mini-insignias junto al nombre", () => {
  const perfil = fs.readFileSync(path.resolve("client/src/pages/Perfil.tsx"), "utf8");
  const publico = fs.readFileSync(path.resolve("client/src/pages/PerfilPublico.tsx"), "utf8");
  assert.ok(!perfil.includes("<Sello3D"), "Perfil.tsx no debe duplicar la insignia junto al nombre");
  assert.ok(!publico.includes("<Sello3D"), "PerfilPublico.tsx no debe duplicar la insignia junto al nombre");
  assert.ok(!publico.includes('data-testid="perfil-mininsignias"'), "PerfilPublico.tsx no debe mostrar mini-insignias junto al nombre");
  assert.ok(perfil.includes("<SelloAvatar"), "Perfil.tsx mantiene la insignia en el avatar");
  assert.ok(publico.includes("<SelloAvatar"), "PerfilPublico.tsx mantiene la insignia en el avatar");
});