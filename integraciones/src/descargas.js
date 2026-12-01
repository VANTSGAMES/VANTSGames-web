// VANTS · Integraciones · Descargas oficiales (GET /descargas, público)
// -----------------------------------------------------------------------------
// Última versión publicada de cada app, con enlace directo al instalador:
//   - VANTS PC        → feispla/Vants-Releases, tags v*         (VANTS-Setup-*.exe + SHA256SUMS.txt)
//   - VANTS Clipper   → feispla/Vants-Releases, tags clipper-v* (VANTS-Clipper-Setup-*.exe + CLIPPER-SHA256SUMS.txt)
//   - VANTS Android   → feispla/App-Android, última release     (VANTS-Android-release.apk + SHA256SUMS.txt)
// Se consulta la API pública de GitHub desde el servidor (caché 10 min) para que la
// web no dependa de la CSP ni del límite de 60 peticiones/h por IP del navegador.

const GH = 'https://api.github.com/repos/';

export function elegirRelease(releases, prefijo, patronAsset, patronSha) {
  const r = (Array.isArray(releases) ? releases : []).find((x) => x && !x.draft && !x.prerelease && String(x.tag_name || '').startsWith(prefijo) && (prefijo !== 'v' || /^v\d/.test(x.tag_name)));
  if (!r) return null;
  const asset = (r.assets || []).find((a) => patronAsset.test(String(a.name || '')));
  if (!asset) return null;
  const sha = (r.assets || []).find((a) => patronSha.test(String(a.name || '')));
  return {
    version: String(r.tag_name).replace(/^(clipper-)?v/, ''),
    tag: r.tag_name,
    fecha: r.published_at || null,
    archivo: asset.name,
    url: asset.browser_download_url,
    bytes: asset.size || null,
    sha256_url: sha ? sha.browser_download_url : null,
    notas_url: r.html_url,
  };
}

async function releases(repo, fetchImpl, token) {
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'vants-descargas' };
  if (token) headers.authorization = 'Bearer ' + token;
  const r = await fetchImpl(GH + repo + '/releases?per_page=30', { headers, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('github_' + r.status);
  return r.json();
}

export async function descargasOficiales(env, fetchImpl = fetch) {
  const [vr, android] = await Promise.all([
    releases('feispla/Vants-Releases', fetchImpl, env.GITHUB_TOKEN).catch(() => []),
    releases('feispla/App-Android', fetchImpl, env.GITHUB_TOKEN).catch(() => []),
  ]);
  return {
    pc: elegirRelease(vr, 'v', /^VANTS-Setup-[\d.]+\.exe$/i, /^SHA256SUMS\.txt$/i),
    clipper: elegirRelease(vr, 'clipper-v', /^VANTS-Clipper-Setup-[\d.]+\.exe$/i, /^CLIPPER-SHA256SUMS\.txt$/i),
    android: elegirRelease(android, 'v', /^VANTS-Android-release\.apk$/i, /^SHA256SUMS\.txt$/i),
    suite_ps1: 'https://raw.githubusercontent.com/feispla/Vants-Releases/main/install.ps1',
  };
}

export async function rutasDescargas(req, env, url, p, m, H) {
  if (p !== '/descargas' || m !== 'GET') return null;
  const d = await H.cacheado('descargas', 600_000, () => descargasOficiales(env));
  return H.json({ ok: true, ...d }, 200, { 'Cache-Control': 'public, max-age=300' });
}
