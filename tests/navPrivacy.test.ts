import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { NAV, PERFIL_LINKS } from "../client/src/lib/nav";

test("NAV del panel expone Inicio, Torneos, Estadísticas, Clips, Comunidad, Recargar, Soporte y VANTS Pro; rutas privadas solo con privado:true", () => {
  const forbidden = ["/clips", "/membresias", "/tienda"];

  // Sin sesión no se expone ninguna ruta privada (los enlaces marcados privado:true se filtran en el Header).
  const publicos = NAV.flatMap((g) => g.links.filter((l) => !l.privado).map((l) => l.to));
  for (const route of [...forbidden, "/torneos"]) {
    assert.equal(
      publicos.some((to) => to === route || to.startsWith(route + "/")),
      false,
      `NAV no debe exponer ${route} sin sesión`,
    );
  }
  // Cualquier enlace hacia una ruta privada debe llevar explícitamente privado: true.
  for (const l of NAV.flatMap((g) => g.links)) {
    if (["/torneos", ...forbidden].some((r) => l.to === r || l.to.startsWith(r + "/"))) {
      assert.equal(l.privado, true, `El enlace ${l.to} debe llevar privado: true`);
    }
  }
  assert.deepEqual(
    NAV.map((g) => ({ label: g.label, base: g.base, sublinks: g.links.length })),
    [
      { label: "Inicio", base: "/", sublinks: 0 },
      { label: "Torneos", base: "/torneos", sublinks: 6 },
      { label: "Estadísticas", base: "/resumen", sublinks: 3 },
      { label: "Clips", base: "/clips", sublinks: 1 },
      { label: "Comunidad", base: "/comunidad", sublinks: 2 },
      { label: "Recargar", base: "/recargar", sublinks: 0 },
      { label: "Soporte", base: "/soporte", sublinks: 0 },
      { label: "VANTS Pro", base: "/membresias", sublinks: 0 },
    ],
    "NAV del panel: Inicio, Torneos, Estadísticas, Clips, Comunidad, Recargar, Soporte y VANTS Pro",
  );
  assert.ok(NAV.flatMap((g) => g.links).some((l) => l.to === "/en-vivo"), "En vivo sigue accesible");
});

test("PERFIL_LINKS y Perfil.tsx enlazan únicamente a vistas nuevas (sin /track ni subrutas viejas)", () => {
  const tos = PERFIL_LINKS.map((l) => l.to);
  assert.deepEqual(
    PERFIL_LINKS.map((l) => ({ label: l.label, to: l.to })),
    [
      { label: "Mi perfil", to: "/perfil" },
      { label: "Resumen", to: "/resumen" },
      { label: "Partidas", to: "/perfil/partidas" },
      { label: "Clasificación y logros", to: "/clasificacion" },
      { label: "Inventario", to: "/inventario" },
      { label: "Recargar", to: "/recargar" },
      { label: "Configuración", to: "/perfil/ajustes" },
      { label: "Soporte", to: "/soporte" },
    ],
  );
  for (const forbiddenTo of ["/track", "/perfil/logros", "/perfil/creditos", "/perfil/membresia", "/nube", "/equipos", "/workspace"]) {
    assert.equal(tos.includes(forbiddenTo), false, `PERFIL_LINKS no debe incluir ruta vieja ${forbiddenTo}`);
  }
  const perfil = fs.readFileSync(path.resolve("client/src/pages/Perfil.tsx"), "utf8");
  assert.ok(perfil.includes('data-testid="perfil-card-planes"'), "Mi perfil debe tener acceso a Planes");
  assert.ok(perfil.includes('{ to: "/resumen", label: "Resumen" }'), "La barra de perfil debe incluir Resumen");
  assert.ok(perfil.includes('{ to: "/perfil/partidas", label: "Partidas" }'), "La barra de perfil debe incluir Partidas");
  assert.ok(perfil.includes('{ to: "/clasificacion", label: "Clasificación y logros" }'), "La barra de perfil debe incluir Clasificación y logros");
  assert.ok(perfil.includes('{ to: "/perfil/cuentas", label: "Cuentas" }'), "La barra de perfil debe incluir Cuentas");
  assert.ok(perfil.includes('{ to: "/perfil/ajustes", label: "Configuración" }'), "La barra de perfil debe incluir Configuración");
  assert.ok(perfil.includes('{ to: "/soporte", label: "Soporte" }'), "La barra de perfil debe incluir Soporte");
  assert.equal(perfil.includes('href="/track"'), false, "Perfil.tsx no debe enlazar al /track viejo");
  assert.equal(perfil.includes('to: "/track"'), false, "Perfil.tsx no debe tener pestaña al /track viejo");
  assert.equal(perfil.includes('to: "/nube"'), false, "Perfil.tsx no debe tener pestaña al /nube viejo");
  assert.equal(perfil.includes('data-testid="perfil-accesos"'), false, "Mi perfil no debe repetir el panel duplicado de accesos (Tu panel)");
  assert.equal(perfil.includes("Tu panel"), false, "Mi perfil no debe mostrar el bloque Tu panel");
  assert.ok(perfil.includes('data-testid="ajustes-perfil-preview"'), "Nombre público debe mostrar vista previa del perfil con insignia");
  assert.ok(perfil.includes("<SelloAvatar s={sello} size={40} />") && perfil.includes("<SelloAvatar s={selloAvatar} size={36} />"), "La insignia debe ir en la esquina del avatar en Mi perfil y Nombre público");
  const ficha = fs.readFileSync(path.resolve("client/src/pages/PerfilFicha.tsx"), "utf8");
  assert.equal(ficha.includes('"/track"'), false, "PerfilFicha no debe enlazar al /track viejo");
  assert.equal(ficha.includes('"/perfil/logros"'), false, "PerfilFicha no debe enlazar al /perfil/logros viejo");
  assert.equal(ficha.includes('"/equipos"'), false, "PerfilFicha no debe enlazar al /equipos viejo");
});

test("Eventos y Noticias no existen: sus rutas redirigen y no aparecen en la navegación", () => {
  const app = fs.readFileSync(path.resolve("client/src/App.tsx"), "utf8");
  const nav = fs.readFileSync(path.resolve("client/src/lib/nav.ts"), "utf8");
  const layout = fs.readFileSync(path.resolve("client/src/components/Layout.tsx"), "utf8");
  assert.ok(app.includes('["/comunidad/eventos", "/comunidad"]'), "/comunidad/eventos redirige a /comunidad");
  assert.ok(app.includes('["/noticias", "/"]'), "/noticias redirige a /");
  for (const src of [nav, layout]) {
    assert.ok(!src.includes('"/comunidad/eventos"'), "sin enlace a Eventos");
    assert.ok(!src.includes('"/noticias"'), "sin enlace a Noticias");
  }
  const home = fs.readFileSync(path.resolve("client/src/pages/Home.tsx"), "utf8");
  assert.ok(!home.includes("PanelIA"), "la portada no lleva la barra de VANTS IA (ya está el botón flotante)");
});

test("Home.tsx no muestra secciones públicas de Planes, Tienda, Clips, Torneos, Comunidad ni Ranking global", () => {
  const home = fs.readFileSync(path.resolve("client/src/pages/Home.tsx"), "utf8");
  for (const forbiddenId of ['id="membresias"', 'id="tienda"', 'id="clips"', 'id="torneos"', 'id="eventos"', 'id="noticias"', 'id="twitch"', 'id="agenda"', 'id="ranking"', "Ranking global"]) {
    assert.equal(home.includes(forbiddenId), false, `Home.tsx no debe incluir ${forbiddenId}`);
  }
});

test("Comunidad incluye Mis clips (privado) y Torneos, sin las secciones antiguas de CONNECT ni Tienda", () => {
  const comunidad = fs.readFileSync(path.resolve("client/src/pages/Comunidad.tsx"), "utf8");
  assert.ok(comunidad.includes('id="mis-clips-privados"'), "Comunidad debe incluir la sección mis-clips-privados");
  assert.ok(comunidad.includes('<AuthGate what="tus clips privados">'), "Clips dentro de Comunidad debe estar protegido con AuthGate");
  assert.ok(comunidad.includes("<MiBiblioteca />"), "Clips dentro de Comunidad debe mostrar la biblioteca privada del jugador");
  assert.ok(comunidad.includes('id="torneos-comunidad"'), "Comunidad debe incluir la sección de Torneos");
  assert.ok(comunidad.includes("<TorneosLista embedded />"), "Comunidad debe renderizar TorneosLista embebido");
  assert.equal(comunidad.includes("<TiendaContenido"), false, "Comunidad no debe renderizar TiendaContenido");
  for (const removed of [
    "Buscador LFG / Scrims",
    "Muro / Foro",
    "Misiones Semanales",
    "Votaciones y Pick'em",
    "Eventos y Showmatches",
    'id="lfg-comunidad"',
    'id="foro-comunidad"',
    'id="misiones-comunidad"',
    'id="votaciones-comunidad"',
    'id="eventos-comunidad"',
    'id="actividad"',
    'id="noticias-c"',
  ]) {
    assert.equal(comunidad.includes(removed), false, `Comunidad.tsx no debe incluir ${removed}`);
  }
});

test("App.tsx protege con Privado/AuthGate las rutas privadas y redirige /tienda y /workspace", () => {
  const app = fs.readFileSync(path.resolve("client/src/App.tsx"), "utf8");
  // Lo que es de cada jugador (o una acción) pide sesión.
  for (const routePath of [
    'path="/membresias"',
    'path="/clips"',
    'path="/torneos/crear"',
    'path="/mi-calendario"',
  ]) {
    const line = app.split("\n").find((l) => l.includes(routePath));
    assert.ok(line, `Debe existir la ruta ${routePath}`);
    assert.ok(line.includes("<Privado"), `La ruta ${routePath} debe estar protegida con <Privado>`);
  }
  // Ver torneos, agenda, resultados, bracket y ligas es público (tráfico, buscadores y marcas);
  // inscribirse sigue pidiendo sesión dentro de la propia página.
  for (const routePath of ['path="/torneos"', 'path="/torneos/:slug"', 'path="/agenda"', 'path="/resultados"', 'path="/bracket"', 'path="/ligas"']) {
    const line = app.split("\n").find((l) => l.includes(routePath));
    assert.ok(line, `Debe existir la ruta ${routePath}`);
    assert.equal(line.includes("<Privado"), false, `La ruta ${routePath} debe ser pública`);
  }
  assert.match(fs.readFileSync(path.resolve("client/src/pages/Torneos.tsx"), "utf8"), /Iniciar sesión para inscribirte/);
  assert.ok(app.includes('["/tienda", "/recargar"]'), "/tienda debe redirigir a /recargar");
  assert.ok(app.includes('["/workspace", "/perfil"]'), "/workspace debe redirigir a /perfil");
  assert.equal(app.includes("component={Workspace}"), false, "App.tsx no debe montar Workspace Pro");
  const authWorker = fs.readFileSync(path.resolve("integraciones/src/auth.js"), "utf8");
  assert.equal(authWorker.includes("drive.file"), false, "VANTS Identity no debe pedir permisos de Google Drive");
  assert.equal(authWorker.includes("integ_google_drive_tokens"), false, "VANTS Identity no debe guardar tokens de Google Drive");
});

test("Perfil y PerfilPublico muestran la bandera del país junto al nombre y el día en que se unió a VANTS", () => {
  const perfil = fs.readFileSync(path.resolve("client/src/pages/Perfil.tsx"), "utf8");
  const publico = fs.readFileSync(path.resolve("client/src/pages/PerfilPublico.tsx"), "utf8");
  assert.ok(perfil.includes("<BanderaPais"), "Perfil.tsx debe mostrar BanderaPais junto al nombre");
  assert.ok(perfil.includes("Se unió a VANTS el"), "Perfil.tsx debe mostrar la fecha en que se unió a VANTS");
  assert.ok(publico.includes("<BanderaPais"), "PerfilPublico.tsx debe mostrar BanderaPais junto al nombre");
  assert.ok(publico.includes("Se unió a VANTS el"), "PerfilPublico.tsx debe mostrar la fecha en que se unió a VANTS");
  assert.ok(perfil.includes('data-testid="ajustes-grid"'), "Configuración debe usar la grilla de dos columnas");
  assert.ok(perfil.includes("lg:grid-cols-2"), "Configuración debe mostrar Ficha pública al lado de Nombre público en escritorio");
  assert.ok(perfil.includes('data-testid="input-banner-file"'), "Banner debe subirse desde el ordenador con input file");
  assert.equal(perfil.includes("Banner (URL de imagen)"), false, "No debe pedir URL de imagen para el banner");
});

test("JUEGOS expone 9 juegos y excluye Clash Royale y Super Smash", async () => {
  const { JUEGOS } = await import("../client/src/lib/juegos");
  const slugs = JUEGOS.map((j) => j.slug);
  assert.deepEqual(slugs, ["valorant", "cs2", "fortnite", "fc27", "freefire", "lol", "wildrift", "warzone", "mlbb"]);
  for (const removed of ["clashroyale", "smash"]) {
    assert.equal(slugs.includes(removed), false, `JUEGOS no debe incluir ${removed}`);
  }
  const fortnite = fs.readFileSync(path.resolve("client/src/components/Fortnite.tsx"), "utf8");
  assert.ok(fortnite.includes('<span className="d-3">Epic Games</span>'), "TarjetaEpic debe mostrar solo Epic Games");
  assert.equal(fortnite.includes("Epic Games · Fortnite"), false, "TarjetaEpic no debe mostrar · Fortnite");
  const perfil = fs.readFileSync(path.resolve("client/src/pages/Perfil.tsx"), "utf8");
  assert.ok(perfil.includes('data-testid="valorant-arriba-riot"'), "Cuenta de VALORANT (Riot ID) debe ir arriba de Riot Games");
  assert.equal(perfil.includes('data-testid="perfil-insignias"'), false, "Mis insignias no debe mostrarse en el resumen del perfil");
  assert.equal(perfil.includes("<ResumenLogros />"), false, "Logros conseguidos no debe mostrarse en el resumen del perfil");
  const membresias = fs.readFileSync(path.resolve("client/src/pages/Membresias.tsx"), "utf8");
  assert.ok(membresias.includes('data-testid="logros-mis-insignias"'), "Mis insignias debe mostrarse en Insignias y logros");
  assert.ok(membresias.includes('data-testid="logros-resumen"'), "Logros conseguidos debe mostrarse en Insignias y logros");
  assert.equal(perfil.includes("user?.email"), false, "Perfil.tsx no debe mostrar el correo de la cuenta");
  assert.ok(perfil.includes('data-testid="cuentas-col-izq"'), "Cuentas debe usar columnas independientes para evitar huecos verticales");
  assert.ok(perfil.includes('["faceit", "steam", "twitch"]'), "Steam debe ir inmediatamente debajo de FACEIT en la columna izquierda");
  const layout = fs.readFileSync(path.resolve("client/src/components/Layout.tsx"), "utf8");
  assert.equal(layout.includes('data-testid="button-menu"'), false, "Layout.tsx no debe mostrar botón Menú en móvil");
  assert.equal(layout.includes('"Menú"'), false, "Layout.tsx no debe mostrar el texto Menú en móvil");
  assert.ok(layout.includes('data-testid="nav-movil"'), "Layout.tsx debe incluir navegación directa en móvil");
  assert.equal(layout.includes('data-testid="button-open-search"'), false, "Layout.tsx no debe mostrar el botón Buscar");
  assert.equal(layout.includes(">Buscar<"), false, "Layout.tsx no debe mostrar el texto Buscar en la barra superior");
});

test("Fotos de jugadores registrados se sincronizan y muestran con referrerPolicy no-referrer en Sala, Ranked y Perfil", () => {
  const uiVants = fs.readFileSync(path.resolve("client/src/components/ui-vants.tsx"), "utf8");
  assert.ok(uiVants.includes("export function AvatarImg"), "ui-vants.tsx debe exportar AvatarImg");
  assert.ok(uiVants.includes('referrerPolicy="no-referrer"'), "AvatarImg debe incluir referrerPolicy no-referrer para fotos de Google");

  const auth = fs.readFileSync(path.resolve("client/src/lib/auth.tsx"), "utf8");
  assert.ok(auth.includes("/int/perfil/foto"), "AuthProvider debe sincronizar automáticamente la foto de cuenta al registrarse/iniciar sesión");
  assert.ok(auth.includes('queryKey: ["/int/ranking", false]'), "AuthProvider debe invalidar el caché de ranking al sincronizar la foto");

  const domain = fs.readFileSync(path.resolve("client/src/components/domain.tsx"), "utf8");
  assert.ok(domain.includes("<AvatarImg"), "PlayerTile debe renderizar AvatarImg cuando el jugador tiene foto");

  const vants = fs.readFileSync(path.resolve("client/src/pages/Vants.tsx"), "utf8");
  assert.ok(vants.includes("<AvatarConInsignia"), "Ranked en Vants.tsx debe renderizar AvatarConInsignia con foto e insignia en podio, tabla FACEIT y XP VANTS");
  assert.ok(vants.includes("resolveSyncedAvatar"), "Ranked debe mostrar la foto sincronizada del jugador registrado");

  const publico = fs.readFileSync(path.resolve("client/src/pages/PerfilPublico.tsx"), "utf8");
  assert.ok(publico.includes("<AvatarConInsignia"), "CuentasRegistradas en Sala debe mostrar la insignia en la esquina del avatar igual que en Perfil");
  assert.ok(publico.includes("mergeSalaAccounts"), "CuentasRegistradas en Sala debe fusionar cuentas registradas y jugadores de plantillas con sus fotos");

  const membresias = fs.readFileSync(path.resolve("client/src/pages/Membresias.tsx"), "utf8");
  assert.ok(membresias.includes("<VitrinaInsignias"), "Insignias y logros debe incluir VitrinaInsignias para elegir y ordenar insignias");
  assert.ok(membresias.includes("getGrantedBadges"), "Insignias y logros debe otorgar automáticamente FOUNDER y MEMBER");

  const vitrina = fs.readFileSync(path.resolve("client/src/components/VitrinaInsignias.tsx"), "utf8");
  assert.ok(vitrina.includes("VITRINA DE INSIGNIAS"), "VitrinaInsignias debe mostrar el título VITRINA DE INSIGNIAS");
  assert.ok(vitrina.includes("GUARDAR VITRINA"), "VitrinaInsignias debe incluir el botón GUARDAR VITRINA");
  assert.ok(vitrina.includes('label: "VANTS"') && vitrina.includes("Owner Oficial de la Organización"), "La insignia SOCIO debe llamarse VANTS con tooltip Owner Oficial de la Organización");
  assert.equal(vitrina.includes("SOCIO VANTS"), false, "VitrinaInsignias no debe mostrar SOCIO VANTS");
  assert.ok(membresias.includes('data-testid="plan-activo-unico"'), "Membresias debe mostrar solo el plan activo cuando el jugador ya tiene un plan");
  assert.ok(membresias.includes('data-testid="membresia-owner-total"'), "Membresias debe mostrar acceso total sin planes comerciales para el Owner");

  const comunidad = fs.readFileSync(path.resolve("client/src/pages/Comunidad.tsx"), "utf8");
  assert.ok(comunidad.includes('id="directos-comunidad"'), "Comunidad debe incluir la sección de directos en vivo Twitch y Kick");
  assert.ok(comunidad.includes("<AlertaLiveRoja"), "Comunidad debe mostrar la alerta roja cuando alguien está en vivo");
  assert.ok(comunidad.includes("<DirectosComunidad"), "Comunidad debe incluir el hub de directos Twitch y Kick");

  assert.ok(publico.includes("<AlertaLiveRoja"), "PerfilPublico debe mostrar alerta roja cuando el jugador está en vivo");
  assert.ok(publico.includes("<ReproductorEnVivo"), "PerfilPublico debe permitir ver el directo dentro de VANTS");
  assert.ok(publico.includes('data-testid="perfil-publico-live-tag"'), "PerfilPublico debe mostrar el indicador rojo EN VIVO en la cabecera");
});




test("NAV_INVITADO: barra simple sin sesión con destinos públicos y Header limpio (sin lupa ni Android)", async () => {
  const { NAV_INVITADO, SITE_SEARCH_LINKS } = await import("../client/src/lib/nav");
  assert.deepEqual(
    NAV_INVITADO.map((l) => ({ label: l.label, to: l.to })),
    [
      { label: "Copas", to: "/copas" },
      { label: "Estadísticas", to: "/resumen" },
      { label: "Clasificación", to: "/clasificacion" },
      { label: "En vivo", to: "/en-vivo" },
      { label: "Soporte", to: "/soporte" },
    ],
  );
  const searchTos = SITE_SEARCH_LINKS.map((l) => l.to);
  for (const required of ["/resumen", "/ligas", "/copas", "/mi-equipo", "/mi-equipo/plantilla", "/mi-calendario", "/inventario", "/recargar", "/transacciones", "/soporte", "/perfil/partidas", "/clasificacion"]) {
    assert.ok(searchTos.includes(required), `SITE_SEARCH_LINKS debe indexar ${required}`);
  }
  const layout = fs.readFileSync(path.resolve("client/src/components/Layout.tsx"), "utf8");
  assert.ok(layout.includes("NAV_INVITADO.map"), "El Header debe pintar NAV_INVITADO sin sesión");
  assert.ok(layout.includes('data-testid="sidebar-nav"'), "Layout debe renderizar la navegación lateral izquierda");
  assert.ok(/autenticado \?[\s\S]*<RailWeb/.test(layout), "El rail lateral completo (<RailWeb>) solo se pinta con sesión");
  assert.ok(layout.includes("<CajonInvitado"), "Layout debe incluir cajón móvil público para visitantes sin sesión");
  assert.equal(layout.includes("button-command-palette"), false, "Header no debe mostrar botón de lupa");
  assert.equal(layout.includes("<PWAInstallButton"), false, "Header no debe mostrar el icono de Android");
});

test("Header muestra solo el icono de Android (sin 'Instalar app') y créditos/datos del jugador viven solo en Perfil", () => {
  const pwa = fs.readFileSync(path.resolve("client/src/components/PWAInstallButton.tsx"), "utf8");
  assert.ok(pwa.includes('data-testid="button-app-android"'), "PWAInstallButton debe mantener el botón de Android");
  assert.equal(pwa.includes("Instalar app"), false, "PWAInstallButton no debe mostrar el texto 'Instalar app'");

  const layout = fs.readFileSync(path.resolve("client/src/components/Layout.tsx"), "utf8");
  assert.equal(layout.includes("SaldoChip"), false, "Layout.tsx no debe mostrar SaldoChip de créditos en el Header");
  assert.equal(layout.includes('data-testid="chip-saldo"'), false, "Layout.tsx no debe renderizar chip-saldo fuera del perfil");
  assert.equal(layout.includes("/int/creditos"), false, "Layout.tsx no debe consultar /int/creditos");
  assert.equal(layout.includes("/perfil/creditos"), false, "Layout.tsx no debe enlazar a /perfil/creditos fuera del perfil");
  assert.equal(layout.includes('data-testid="menu-pop"'), false, "Layout.tsx no debe usar popovers flotantes en el panel lateral");
  const footerSrc = layout.slice(layout.indexOf("export function Footer"));
  assert.equal(footerSrc.includes("/perfil/membresia"), false, "Footer no debe duplicar enlace directo a /perfil/membresia");
  assert.equal(footerSrc.includes("/perfil/ajustes"), false, "Footer no debe duplicar enlace directo a /perfil/ajustes");

  const home = fs.readFileSync(path.resolve("client/src/pages/Home.tsx"), "utf8");
  assert.equal(home.includes("/int/creditos"), false, "Home.tsx no debe consultar ni mostrar créditos del jugador");
  assert.equal(home.includes("/perfil/creditos"), false, "Home.tsx no debe duplicar accesos a créditos");
  assert.equal(home.includes("/perfil/membresia"), false, "Home.tsx no debe duplicar accesos a planes del jugador");
  assert.equal(home.includes("Instalar la app"), false, "Home.tsx no debe mostrar tarjeta 'Instalar la app'");

  const perfil = fs.readFileSync(path.resolve("client/src/pages/Perfil.tsx"), "utf8");
  assert.ok(perfil.includes('to: "/recargar"'), "Perfil.tsx debe enlazar créditos a la vista nueva /recargar");
  assert.ok(perfil.includes('data-testid="perfil-card-creditos"'), "Perfil.tsx debe mostrar el resumen de créditos dentro del perfil");

  assert.ok(home.includes('data-testid="home-v6"'), "Home.tsx debe mostrar el Inicio limpio v6 sin tarjetas de directorio");
  assert.equal(home.includes("Abrir interfaz"), false, "Home.tsx no debe meter el directorio de otras interfaces en el Inicio");
  assert.equal(home.includes("Diamantes, UC, CP"), false, "Home.tsx no debe mostrar el preview antiguo de recargas");
  assert.equal(home.includes("clashroyale"), false, "Home.tsx no debe mostrar Clash Royale");

  assert.ok(layout.includes('data-testid="footer-competir"'), "Footer debe incluir la columna Competir");
  assert.ok(layout.includes('data-testid="footer-plataforma"'), "Footer debe incluir la columna Ecosistema");
  const bloqueCuenta = layout.slice(layout.indexOf('data-testid="footer-cuenta-jugador"'), layout.indexOf("</ul>", layout.indexOf('data-testid="footer-cuenta-jugador"')));
  assert.ok(bloqueCuenta.includes('href="/perfil"') && bloqueCuenta.includes('href="/soporte"'), "Footer debe incluir acceso a Mi perfil y Soporte");
  assert.ok(bloqueCuenta.includes('href="/entrar"') && bloqueCuenta.includes('href="/registro"'), "Footer sin sesión debe incluir acceso a Entrar y Crear cuenta");
  const bloquePlataforma = layout.slice(layout.indexOf('data-testid="footer-plataforma"'), layout.indexOf("</ul>", layout.indexOf('data-testid="footer-plataforma"')));
  assert.equal(bloquePlataforma.includes("/guia"), false, "Ecosistema en Footer no debe duplicar Guía del jugador");
  assert.equal(bloquePlataforma.includes("/servicios"), false, "Ecosistema en Footer no debe duplicar Servicios");

  for (const archivo of ["client/src/content/privacidad.html", "client/src/content/terminos.html", "client/src/content/eula.html", "client/public/llms.txt"]) {
    const txt = fs.readFileSync(path.resolve(archivo), "utf8");
    assert.equal(txt.includes("agentmail.to"), false, `${archivo} no debe contener agentmail.to`);
    for (const correo of ["soporte@vants.cc", "hola@vants.cc", "contacto@vants.cc"]) {
      assert.ok(txt.includes(correo), `${archivo} debe incluir el correo oficial ${correo}`);
    }
  }
  for (const legalDoc of ["client/src/content/privacidad.html", "client/src/content/terminos.html", "client/src/content/eula.html"]) {
    const txt = fs.readFileSync(path.resolve(legalDoc), "utf8");
    assert.ok(txt.includes("VANTS Identity"), `${legalDoc} debe mencionar VANTS Identity`);
    assert.ok(txt.includes("VANTS Group Limited"), `${legalDoc} debe identificar a VANTS Group Limited`);
    for (const obsoleto of ["Auth0", "Okta", "Neon", "vlr.gg", "GitHub Pages", "ValoTracker"]) {
      assert.equal(txt.includes(obsoleto), false, `${legalDoc} no debe mencionar proveedor obsoleto: ${obsoleto}`);
    }
  }
  const terminosHtml = fs.readFileSync(path.resolve("client/src/content/terminos.html"), "utf8");
  for (const clausula of ["Venezuela", "Latinoamérica", "España", "Estados Unidos", "Renovación automática", "30 días calendario", "VPN", "DMCA", "Separabilidad", "/eula"]) {
    assert.ok(terminosHtml.includes(clausula), `terminos.html debe cubrir: ${clausula}`);
  }
  const privacidadHtml = fs.readFileSync(path.resolve("client/src/content/privacidad.html"), "utf8");
  for (const clausula of ["Venezuela", "Latinoamérica", "España", "Estados Unidos", "Ejecución de contrato", "Interés legítimo", "VANTS AI", "VANTS Shield", "vants_cookie_consent_v1", "autoridad de protección de datos", "/eula"]) {
    assert.ok(privacidadHtml.includes(clausula), `privacidad.html debe cubrir: ${clausula}`);
  }
  assert.ok(layout.includes('<Link href="/eula"'), "Footer debe enlazar a /eula");
  const appSrc = fs.readFileSync(path.resolve("client/src/App.tsx"), "utf8");
  assert.ok(appSrc.includes('path="/eula"'), "App.tsx debe registrar la ruta /eula");
  for (const f of ["client/src/pages/Juegos.tsx", "client/src/pages/PerfilPublico.tsx", "client/src/pages/Control.tsx", "client/src/pages/Perfil.tsx", "client/src/lib/valotrackerEstado.ts"]) {
    const txt = fs.readFileSync(path.resolve(f), "utf8");
    assert.equal(txt.includes("ValoTracker"), false, `${f} no debe mostrar ValoTracker (usar VantsTracker)`);
    assert.ok(txt.includes("VantsTracker"), `${f} debe usar VantsTracker`);
  }

  for (const red of [
    "https://www.twitch.tv/vantsgg",
    "https://www.youtube.com/@vantsgg",
    "https://www.instagram.com/vantsgames",
    "https://x.com/vantsgg",
    "https://www.tiktok.com/@vantsgg",
    "https://github.com/VANTSGAMES",
  ]) {
    assert.ok(layout.includes(red), `Footer debe incluir ${red}`);
  }
  assert.equal(layout.includes("twitch.tv/feisreal"), false, "Footer no debe conservar el enlace antiguo feisreal");
  assert.equal(layout.includes("youtube.com/@feispla"), false, "Footer no debe conservar el enlace antiguo @feispla");
  assert.ok(fs.existsSync(path.resolve("client/public/brand/logo-github.svg")), "Debe existir logo-github.svg");
  assert.ok(layout.includes("VANTS Group Limited. Todos los derechos reservados."), "Footer debe mostrar el copyright de VANTS Group Limited");
  assert.equal(layout.includes("son marcas de Riot Games"), false, "Footer no debe repetir el bloque de marcas que ya está en Términos");

  const bloqueJuegos = layout.slice(layout.indexOf('data-testid="footer-juegos"'), layout.indexOf("</ul>", layout.indexOf('data-testid="footer-juegos"')));
  const ordenJuegosFooter = [...bloqueJuegos.matchAll(/<Link href="([^"]+)"[^>]*>([^<]+)<\/Link>/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(ordenJuegosFooter, [
    ["/torneos?juego=valorant", "VALORANT"],
    ["/torneos?juego=cs2", "CS2"],
    ["/torneos?juego=fortnite", "Fortnite"],
    ["/torneos?juego=fc27", "EA SPORTS FC 27"],
    ["/torneos", "Ver todos los torneos"],
  ]);
});

