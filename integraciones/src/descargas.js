// VANTS · Integraciones · Descargas oficiales (GET /descargas, público)
// -----------------------------------------------------------------------------
// Última versión publicada de cada app, con enlace directo al instalador:
//   - VANTS PC        → feispla/Vants-Releases, tags v*         (VANTS-Setup-*.exe + SHA256SUMS.txt)
//   - VANTS Clipper   → feispla/Vants-Releases, tags clipper-v* (VANTS-Clipper-Setup-*.exe + CLIPPER-SHA256SUMS.txt)
//   - VANTS Android   → feispla/VANTSmobile, última release     (VANTS-Android-release.apk + SHA256SUMS.txt)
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
  const baseHeaders = { accept: 'application/vnd.github+json', 'user-agent': 'vants-descargas' };
  const headers = token ? { ...baseHeaders, authorization: 'Bearer ' + token } : baseHeaders;
  let r = await fetchImpl(GH + repo + '/releases?per_page=30', { headers, signal: AbortSignal.timeout(8000) });
  // Si GITHUB_TOKEN caducó o fue revocado, reintenta sin cabecera para repos públicos.
  if (r.status === 401 && token) {
    r = await fetchImpl(GH + repo + '/releases?per_page=30', { headers: baseHeaders, signal: AbortSignal.timeout(8000) });
  }
  if (!r.ok) throw new Error('github_' + r.status);
  return r.json();
}

/** Compara versiones "1.3.10" > "1.3.9". */
export function compararVersion(a, b) {
  const pa = String(a || '0').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '0').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}

/** La release más nueva entre varias fuentes (null si ninguna tiene instalador). */
export function masNueva(...rs) {
  return rs.filter(Boolean).sort((x, y) => compararVersion(y.version, x.version))[0] || null;
}

export async function descargasOficiales(env, fetchImpl = fetch) {
  // Repo público unificado + repos de origen (por si la copia a Vants-Releases no se hizo).
  const [vr, android, escritorio, clipperRepo] = await Promise.all([
    releases('feispla/Vants-Releases', fetchImpl, env.GITHUB_TOKEN).catch(() => []),
    releases('feispla/VANTSmobile', fetchImpl, env.GITHUB_TOKEN).catch(() => []),
    releases('VANTSGAMES/VANTS-desktop', fetchImpl, env.GITHUB_TOKEN).catch(() => []),
    releases('VANTSGAMES/VANTS-Clipper', fetchImpl, env.GITHUB_TOKEN).catch(() => []),
  ]);
  return {
    pc: masNueva(
      elegirRelease(vr, 'v', /^VANTS-Setup-[\d.]+\.exe$/i, /^SHA256SUMS\.txt$/i),
      elegirRelease(escritorio, 'v', /^VANTS-Setup-[\d.]+\.exe$/i, /^SHA256SUMS\.txt$/i),
    ),
    clipper: masNueva(
      elegirRelease(vr, 'clipper-v', /^VANTS-Clipper-Setup-[\d.]+\.exe$/i, /^CLIPPER-SHA256SUMS\.txt$/i),
      elegirRelease(clipperRepo, 'v', /^VANTS-Clipper-Setup-[\d.]+\.exe$/i, /^SHA256SUMS\.txt$/i),
    ),
    android: elegirRelease(android, 'v', /^VANTS-Android-release\.apk$/i, /^SHA256SUMS\.txt$/i),
    suite_ps1: 'https://raw.githubusercontent.com/feispla/Vants-Releases/main/install.ps1',
  };
}

const RE_BINARIO_PC = /^\/descargas\/vants-pc\/(\d+\.\d+\.\d+(?:-[a-z0-9.]+)?)\/(VANTS-(?:Setup|Install)-[\d.]+\.exe)$/i;

/**
 * Proxy sin redirecciones (HTTP 200 directo, soporta HEAD y Range) para
 * Microsoft Partner Center / Store Win32, que rechaza URLs con 301/302.
 */
export async function descargarBinarioPc(req, version, archivo, fetchImpl = fetch) {
  const upstreamUrl = `https://github.com/feispla/Vants-Releases/releases/download/v${version}/${archivo}`;
  const reqHeaders = new Headers({ 'user-agent': 'vants-descargas' });
  const range = req.headers?.get?.('range');
  if (range) reqHeaders.set('range', range);

  const method = req.method === 'HEAD' ? 'HEAD' : 'GET';
  const upstream = await fetchImpl(upstreamUrl, {
    method,
    headers: reqHeaders,
    redirect: 'follow',
  });
  if (!upstream.ok && upstream.status !== 206) {
    return new Response(JSON.stringify({ ok: false, error: 'archivo_no_encontrado', status: upstream.status }), {
      status: upstream.status === 404 ? 404 : 502,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }

  const outHeaders = new Headers();
  outHeaders.set('content-type', 'application/octet-stream');
  outHeaders.set('content-disposition', `attachment; filename="${archivo}"`);
  outHeaders.set('accept-ranges', 'bytes');
  outHeaders.set('cache-control', 'public, max-age=3600');
  for (const h of ['content-length', 'content-range', 'etag', 'last-modified']) {
    const val = upstream.headers.get(h);
    if (val) outHeaders.set(h, val);
  }
  return new Response(method === 'HEAD' ? null : upstream.body, {
    status: upstream.status,
    headers: outHeaders,
  });
}

export async function rutasDescargas(req, env, url, p, m, H) {
  if (p === '/descargas' && m === 'GET') {
    const d = await H.cacheado('descargas', 600_000, () => descargasOficiales(env));
    return H.json({ ok: true, ...d }, 200, { 'Cache-Control': 'public, max-age=300' });
  }
  if (m === 'GET' || m === 'HEAD') {
    const match = RE_BINARIO_PC.exec(p);
    if (match) {
      return descargarBinarioPc(req, match[1], match[2]);
    }
  }
  return null;
}
