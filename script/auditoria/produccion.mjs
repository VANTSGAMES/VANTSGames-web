// Recorre vants.cc en producción (solo lectura) y escribe informe.json.
import { chromium, devices } from "playwright";
import fs from "node:fs";
const BASE = process.env.BASE || "https://vants.cc";
const RUTAS = process.env.RUTAS ? process.env.RUTAS.split(",") : ["/", "/torneos", "/rankeds", "/ranked", "/tienda", "/patrocinadores", "/entrar", "/registro", "/recuperar", "/apps",
  "/juegos/valorant", "/juegos/cs2", "/juegos/fortnite", "/juegos/fc27", "/juegos/freefire", "/juegos/lol", "/juegos/wildrift", "/juegos/warzone", "/juegos/mlbb",
  "/comunidad", "/comunidad/lfg", "/comunidad/foro", "/comunidad/misiones", "/comunidad/votaciones", "/comunidad/eventos",
  "/sala", "/track", "/track/valorant", "/track/cs2", "/track/fortnite", "/guia", "/servicios", "/clipper", "/perfil", "/perfil/estadisticas", "/perfil/cuentas",
  "/equipos", "/equipo-vants", "/noticias", "/eventos", "/en-vivo", "/creadores", "/insignias", "/logros", "/progreso", "/membresias", "/agenda", "/ligas",
  "/arena-3d", "/nube", "/control", "/privacidad", "/terminos", "/ai/", "/estadisticas", "/u/demo", "/ruta-que-no-existe"];
const MODOS = [["escritorio", { viewport: { width: 1440, height: 900 } }], ["movil", devices["iPhone 13"]]];
const informe = { base: BASE, fecha: new Date().toISOString(), paginas: [], apis: [] };
const browser = await chromium.launch();
for (const [modo, opts] of MODOS) {
  const ctx = await browser.newContext({ ...opts, locale: "es-ES" });
  await ctx.addInitScript(() => { try { sessionStorage.setItem("vants_login_prompt_dismissed", "1"); } catch {} });
  for (const ruta of RUTAS) {
    const page = await ctx.newPage();
    const errores = [], fallos = [], analitica = [];
    page.on("console", (m) => { if (m.type() === "error") errores.push(m.text().slice(0, 240)); });
    page.on("pageerror", (e) => errores.push("pageerror: " + String(e.message).slice(0, 240)));
    page.on("requestfailed", (r) => { const u = r.url(); if (!/analytics|cloudflareinsights|ahrefs/.test(u)) fallos.push("FALLO " + u.slice(0, 160) + " " + (r.failure()?.errorText || "")); });
    page.on("response", (r) => { if (/googletagmanager|google-analytics|\/lxic|\/g\/collect/.test(r.url())) analitica.push(r.status() + " " + r.request().method() + " " + r.url().slice(0, 140)); if (r.status() >= 400) fallos.push(r.status() + " " + r.request().method() + " " + r.url().slice(0, 160)); });
    const t0 = Date.now(); let status = 0;
    try {
      const resp = await page.goto(BASE + ruta, { waitUntil: "load", timeout: 30000 });
      status = resp?.status() ?? 0;
      await page.waitForLoadState("networkidle", { timeout: 12000 }).catch(() => {});
      await page.waitForTimeout(1500);
    } catch (e) { errores.push("goto: " + String(e.message).slice(0, 200)); }
    const ms = Date.now() - t0;
    const datos = await page.evaluate(() => {
      const txt = document.body?.innerText || "";
      const raros = [...new Set((txt.match(/[^\n]{0,40}\b(undefined|NaN|\[object Object\]|null)\b[^\n]{0,40}/g) || []).slice(0, 6))];
      const imgs = [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.src).map((i) => i.src.slice(0, 140)).slice(0, 10);
      const ext = [...document.querySelectorAll("a[href]")].map((a) => a.href).filter((h) => /^https?:/.test(h) && !h.startsWith(location.origin)).filter((h, i, s) => s.indexOf(h) === i);
      const vants = ext.filter((h) => /vants\.cc/.test(h));
      const h1 = [...document.querySelectorAll("h1")].map((h) => h.innerText.trim().slice(0, 80));
      const vacios = [...document.querySelectorAll("a,button")].filter((e) => e.offsetParent && !e.innerText.trim() && !e.getAttribute("aria-label") && !e.title && !e.querySelector("img[alt]:not([alt=''])")).length;
      const cargando = /Cargando|Loading/i.test(txt.slice(0, 4000)) ? (txt.match(/[^\n]*(Cargando|Loading)[^\n]*/i) || [""])[0].slice(0, 80) : "";
      const pronto = [...new Set((txt.match(/[^\n]{0,50}\b(pronto|Próximamente|en construcción|coming soon)\b[^\n]{0,30}/gi) || []).slice(0, 8))];
      return { titulo: document.title, h1, url: location.pathname + location.hash, desborde: document.documentElement.scrollWidth - window.innerWidth,
        largoTexto: txt.length, inicio: txt.slice(0, 300).replace(/\s+/g, " "), raros, imgsRotas: imgs, enlacesExternos: ext.slice(0, 15), subdominiosVants: vants, botonesSinNombre: vacios, cargando, pronto,
        noEncontrado: /Fuera del mapa/.test(txt), privado: /Inicia sesión|Entra para|Necesitas (una )?cuenta/i.test(txt.slice(0, 3000)) };
    }).catch((e) => ({ error: String(e.message).slice(0, 200) }));
    const nav = await page.evaluate(() => { const n = performance.getEntriesByType("navigation")[0]; return n ? { ttfb: Math.round(n.responseStart), dcl: Math.round(n.domContentLoadedEventEnd), carga: Math.round(n.loadEventEnd) } : null; }).catch(() => null);
    fs.mkdirSync("capturas/" + modo, { recursive: true });
    await page.screenshot({ path: `capturas/${modo}/${(ruta.replace(/[^a-z0-9]+/gi, "_") || "_")}.png`, fullPage: false }).catch(() => {});
    informe.paginas.push({ modo, ruta, status, ms, nav, ...datos, analitica: [...new Set(analitica)].slice(0, 12), errores: [...new Set(errores)].slice(0, 12), fallos: [...new Set(fallos)].slice(0, 15) });
    await page.close();
  }
  await ctx.close();
}
const APIS = ["/int/salud", "/fn/linker/", "/bot/salud", "/clipper/salud", "/auth/refresh", "/api/health", "/sitemap.xml", "/robots.txt", "/ai", "/.well-known/openid-configuration"];
for (const a of APIS) {
  try { const r = await fetch(BASE + a, { redirect: "manual", method: a === "/auth/refresh" ? "POST" : "GET" }); const t = await r.text(); informe.apis.push({ a, s: r.status, loc: r.headers.get("location"), cuerpo: t.slice(0, 400) }); }
  catch (e) { informe.apis.push({ a, error: String(e) }); }
}
// Inicio de la vinculación sin sesión (debe pedir sesión, no romper).
for (const p of ["kick", "twitch", "discord"]) {
  try { const r = await fetch(BASE + "/fn/linker/api/link/start", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ platform: p, return_to: BASE + "/perfil/cuentas" }) }); informe.apis.push({ a: "link/start " + p, s: r.status, cuerpo: (await r.text()).slice(0, 300) }); } catch (e) { informe.apis.push({ a: "link/start " + p, error: String(e) }); }
}
await browser.close();
fs.writeFileSync("informe.json", JSON.stringify(informe, null, 1));
console.log("PAGINAS", informe.paginas.length);
