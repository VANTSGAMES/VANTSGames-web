// Parche del Worker de producción `vants` para funcionar solo con dominios oficiales (vants.cc):
//   - El bus y el bot se llaman por Service Binding (VANTS_BUS → vants-bus, VANTS_BOT → vantsbot)
//     en lugar de *.vants.workers.dev. Entre Workers de la misma zona, el fetch por dominio
//     público lo bloquea Cloudflare (error 1042), por eso antes se usaba workers.dev.
//   - Si el binding no existe, se mantiene el comportamiento anterior (fetch normal).
// Idempotente (marca VANTS_DOMINIO_OFICIAL_V1). Falla ruidosamente si el código base cambió.
//
// Uso: node parchear-dominio-oficial.mjs src/worker.js
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const MARCA = "/* VANTS_DOMINIO_OFICIAL_V1 */";

// Tolerante a saltos de línea/sangría del código compilado.
const BUS_DE = /new VantsBus\(\{\s*busUrl:\s*env\.VANTS_BUS_URL,\s*projectId:\s*"playvants-web",\s*secret:\s*env\.VANTS_BUS_SECRET\s*\}\)/g;
const BUS_A = 'new VantsBus({ busUrl: env.VANTS_BUS_URL, projectId: "playvants-web", secret: env.VANTS_BUS_SECRET, fetchImpl: env.VANTS_BUS ? (u, i) => env.VANTS_BUS.fetch(u, i) : void 0 })';
const BOT_DE = 'fetch(botUrl + "/evento-discord"';
const BOT_A = '(env.VANTS_BOT ? (u, i) => env.VANTS_BOT.fetch(u, i) : fetch)(botUrl + "/evento-discord"';

export function parchear(codigo) {
  if (codigo.includes(MARCA)) return { codigo, cambios: 0 };
  const faltan = [];
  if (!(codigo.match(BUS_DE) || []).length) faltan.push("new VantsBus({ busUrl: env.VANTS_BUS_URL, … })");
  if (!codigo.includes(BOT_DE)) faltan.push(BOT_DE);
  if (faltan.length) throw new Error("Código base inesperado; no se encontró: " + faltan.join(" | "));
  let c = codigo.replace(BUS_DE, BUS_A).split(BOT_DE).join(BOT_A);
  c = MARCA + "\n" + c;
  return { codigo: c, cambios: 2 };
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const f = process.argv[2];
  const { codigo, cambios } = parchear(readFileSync(f, "utf8"));
  writeFileSync(f, codigo);
  console.log(cambios ? "Dominio oficial: bus y bot por Service Binding" : "Dominio oficial: ya aplicado");
}
