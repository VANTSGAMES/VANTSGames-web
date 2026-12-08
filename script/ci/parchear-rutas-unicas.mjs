// Parche del Worker de producción `vants` para servir todo desde vants.cc (un solo dominio):
//   - vants.cc/int/*      → vants-integraciones  (lo que antes era int.vants.cc/*, sin el prefijo /int)
//   - vants.cc/fn/*       → vants-functions      (igual que fn.vants.cc/fn/*, la ruta no cambia)
//   - vants.cc/clipper/*  → vants-clipper-cloud  (lo que antes era clips.vants.cc/*, sin el prefijo)
//   - vants.cc/bot/*      → vantsbot             (lo que antes era bot.vants.cc/*, sin el prefijo)
//   - vants.cc/ai/*       → vants-ai             (VANTS AI, publicada bajo /ai/)
// Se llama a cada Worker por Service Binding (VANTS_INT, VANTS_FN, VANTS_CLIPS, VANTS_BOT, VANTS_AI): sin salir a
// internet y sin el error 1042 de Cloudflare entre Workers de la misma zona.
// Los subdominios antiguos siguen funcionando: esto solo añade rutas.
// Idempotente (marca VANTS_RUTAS_UNICAS_V1). Falla ruidosamente si el código base cambió.
//
// Uso: node parchear-rutas-unicas.mjs src/worker.js
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const MARCA = "/* VANTS_RUTAS_UNICAS_V1 */";
export const MARCA_V2 = "/* VANTS_RUTAS_UNICAS_V2 */";
export const ANCLA = "    // 2. Activar Sitemap para Google y rutas de Kick";

// [prefijo en vants.cc, binding, origen interno, ¿quitar el prefijo?]
// V1 ya está en producción: no se cambia (el Worker vivo lo trae aplicado). Lo nuevo va en V2.
export const RUTAS = [
  ["/int/", "VANTS_INT", "https://int.vants.cc", true],
  ["/fn/", "VANTS_FN", "https://fn.vants.cc", false],
  ["/clipper/", "VANTS_CLIPS", "https://clips.vants.cc", true],
];
// V2: el bot de Discord (vants.cc/bot/* → bot.vants.cc/*) y VANTS AI (vants.cc/ai/*, que se
// publica ya bajo /ai/ en el Worker vants-ai, así que la ruta no cambia).
export const RUTAS_V2 = [
  ["/bot/", "VANTS_BOT", "https://bot.vants.cc", true],
  ["/ai/", "VANTS_AI", "https://ai.vants.cc", false],
];

function lineas(rutas, v) {
  return rutas.map(([pre, b, origen, quitar]) => {
    const ruta = quitar ? `${v}.slice(${pre.length - 1})` : v;
    return `    if (${v}.startsWith(${JSON.stringify(pre)}) && env && env.${b}) {
      return env.${b}.fetch(new Request(${JSON.stringify(origen)} + ${ruta} + __redir301.search, new Request(request, { redirect: "manual" })));
    }`;
  }).join("\n");
}

export function bloque() {
  return `    ${MARCA}
    const __rutaUnica = __redir301.pathname;
${lineas(RUTAS, "__rutaUnica")}

`;
}

export function bloqueV2() {
  return `    ${MARCA_V2}
    const __rutaUnica2 = __redir301.pathname;
    if (__rutaUnica2 === "/ai" && env && env.VANTS_AI) return Response.redirect("https://vants.cc/ai/" + __redir301.search, 301);
${lineas(RUTAS_V2, "__rutaUnica2")}

`;
}

export function parchear(codigo) {
  const faltan = [];
  if (!codigo.includes(MARCA)) faltan.push([bloque(), RUTAS.length]);
  if (!codigo.includes(MARCA_V2)) faltan.push([bloqueV2(), RUTAS_V2.length]);
  if (!faltan.length) return { codigo, cambios: 0 };
  const n = codigo.split(ANCLA).length - 1;
  if (n !== 1) throw new Error(`Código base inesperado; el ancla "${ANCLA.trim()}" aparece ${n} veces (se esperaba 1)`);
  const texto = faltan.map(([b]) => b).join("");
  return { codigo: codigo.replace(ANCLA, texto + ANCLA), cambios: faltan.reduce((a, [, k]) => a + k, 0) };
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const f = process.argv[2];
  const { codigo, cambios } = parchear(readFileSync(f, "utf8"));
  writeFileSync(f, codigo);
  console.log(cambios ? "Rutas únicas: /int, /fn, /clipper, /bot y /ai servidas desde vants.cc" : "Rutas únicas: ya aplicado");
}
