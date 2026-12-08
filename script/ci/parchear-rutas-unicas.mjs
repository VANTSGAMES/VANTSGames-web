// Parche del Worker de producción `vants` para servir todo desde vants.cc (un solo dominio):
//   - vants.cc/int/*      → vants-integraciones  (lo que antes era int.vants.cc/*, sin el prefijo /int)
//   - vants.cc/fn/*       → vants-functions      (igual que fn.vants.cc/fn/*, la ruta no cambia)
//   - vants.cc/clipper/*  → vants-clipper-cloud  (lo que antes era clips.vants.cc/*, sin el prefijo)
// Se llama a cada Worker por Service Binding (VANTS_INT, VANTS_FN, VANTS_CLIPS): sin salir a
// internet y sin el error 1042 de Cloudflare entre Workers de la misma zona.
// Los subdominios antiguos siguen funcionando: esto solo añade rutas.
// Idempotente (marca VANTS_RUTAS_UNICAS_V1). Falla ruidosamente si el código base cambió.
//
// Uso: node parchear-rutas-unicas.mjs src/worker.js
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const MARCA = "/* VANTS_RUTAS_UNICAS_V1 */";
export const ANCLA = "    // 2. Activar Sitemap para Google y rutas de Kick";

// [prefijo en vants.cc, binding, origen interno, ¿quitar el prefijo?]
export const RUTAS = [
  ["/int/", "VANTS_INT", "https://int.vants.cc", true],
  ["/fn/", "VANTS_FN", "https://fn.vants.cc", false],
  ["/clipper/", "VANTS_CLIPS", "https://clips.vants.cc", true],
];

export function bloque() {
  const lineas = RUTAS.map(([pre, b, origen, quitar]) => {
    const ruta = quitar ? `__rutaUnica.slice(${pre.length - 1})` : "__rutaUnica";
    return `    if (__rutaUnica.startsWith(${JSON.stringify(pre)}) && env && env.${b}) {
      return env.${b}.fetch(new Request(${JSON.stringify(origen)} + ${ruta} + __redir301.search, new Request(request, { redirect: "manual" })));
    }`;
  });
  return `    ${MARCA}
    const __rutaUnica = __redir301.pathname;
${lineas.join("\n")}

`;
}

export function parchear(codigo) {
  if (codigo.includes(MARCA)) return { codigo, cambios: 0 };
  const n = codigo.split(ANCLA).length - 1;
  if (n !== 1) throw new Error(`Código base inesperado; el ancla "${ANCLA.trim()}" aparece ${n} veces (se esperaba 1)`);
  return { codigo: codigo.replace(ANCLA, bloque() + ANCLA), cambios: RUTAS.length };
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const f = process.argv[2];
  const { codigo, cambios } = parchear(readFileSync(f, "utf8"));
  writeFileSync(f, codigo);
  console.log(cambios ? "Rutas únicas: /int, /fn y /clipper servidas desde vants.cc" : "Rutas únicas: ya aplicado");
}
