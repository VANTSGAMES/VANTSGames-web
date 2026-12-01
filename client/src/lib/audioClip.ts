/**
 * Extrae el audio de un clip en el navegador y lo convierte a WAV mono 16 kHz (PCM 16 bits),
 * el formato que espera Whisper. Así se transcriben clips de cualquier tamaño: se envía solo
 * el audio (≈ 1,9 MB por minuto) en lugar del vídeo completo.
 */
export const FRECUENCIA = 16_000;
export const MAX_SEGUNDOS = 240;

/** Mezcla canales a mono. */
export function aMono(canales: Float32Array[]): Float32Array {
  if (canales.length === 1) return canales[0];
  const n = canales[0].length;
  const out = new Float32Array(n);
  for (const c of canales) for (let i = 0; i < n; i++) out[i] += c[i] / canales.length;
  return out;
}

/** Codifica muestras float [-1, 1] como WAV PCM16 mono. */
export function codificarWav(muestras: Float32Array, frecuencia = FRECUENCIA): Uint8Array {
  const datos = muestras.length * 2;
  const buf = new ArrayBuffer(44 + datos);
  const v = new DataView(buf);
  const txt = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  txt(0, "RIFF"); v.setUint32(4, 36 + datos, true); txt(8, "WAVE");
  txt(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, frecuencia, true); v.setUint32(28, frecuencia * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  txt(36, "data"); v.setUint32(40, datos, true);
  for (let i = 0; i < muestras.length; i++) {
    const x = Math.max(-1, Math.min(1, muestras[i]));
    v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  }
  return new Uint8Array(buf);
}

/** ¿Hay sonido audible? (evita mandar a transcribir clips en silencio). */
export function tieneSonido(muestras: Float32Array, umbral = 0.01): boolean {
  let suma = 0;
  const paso = Math.max(1, Math.floor(muestras.length / 20_000));
  let n = 0;
  for (let i = 0; i < muestras.length; i += paso) { suma += muestras[i] * muestras[i]; n++; }
  return n > 0 && Math.sqrt(suma / n) > umbral;
}

/** Descarga el vídeo, decodifica su audio y devuelve el WAV listo para transcribir. */
export async function extraerAudioWav(urlVideo: string): Promise<{ wav: Uint8Array; segundos: number }> {
  const r = await fetch(urlVideo);
  if (!r.ok) throw new Error("video_no_disponible");
  const bytes = await r.arrayBuffer();
  const Ctx = (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext;
  const ctx = new Ctx();
  let audio: AudioBuffer;
  try {
    audio = await ctx.decodeAudioData(bytes);
  } catch {
    throw new Error("clip_sin_audio");
  } finally {
    ctx.close().catch(() => {});
  }
  const segundos = Math.min(audio.duration, MAX_SEGUNDOS);
  const off = new OfflineAudioContext(1, Math.ceil(segundos * FRECUENCIA), FRECUENCIA);
  const src = off.createBufferSource();
  src.buffer = audio;
  src.connect(off.destination);
  src.start(0, 0, segundos);
  const render = await off.startRendering();
  const mono = aMono([render.getChannelData(0)]);
  if (!tieneSonido(mono)) throw new Error("clip_sin_audio");
  return { wav: codificarWav(mono), segundos };
}
