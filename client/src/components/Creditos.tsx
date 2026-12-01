import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { useAuth } from "@/lib/auth";
import { useFeedback } from "./FeedbackProvider";
import { Skel, ErrorBox } from "./ui-vants";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { extraerAudioWav } from "@/lib/audioClip";
import { claveBonoLocal, descuentosPlan, fechaDb, NOMBRE_ACCION, textoMotivo, textoRenovacion, type ResumenCreditos } from "@/lib/creditos";

const CLAVE_CREDITOS: [string, boolean] = ["/int/creditos", true];

/* ---------------------------------------------------------------- bono al iniciar sesión */

/** Reclama el bono diario en cuanto hay sesión (una vez por día; el servidor es idempotente). */
export function BonoDiarioAuto() {
  const { status, user } = useAuth();
  const { toast } = useFeedback();
  const qc = useQueryClient();
  useEffect(() => {
    if (status !== "autenticado") return;
    const clave = claveBonoLocal(user?.sub);
    try { if (localStorage.getItem(clave)) return; } catch { /* sin almacenamiento: se pregunta al servidor */ }
    let vivo = true;
    api<{ concedido: boolean; abonado?: number; racha?: number; saldo: number }>("/int/creditos/bono", { method: "POST", auth: true, body: {} })
      .then((r) => {
        try { localStorage.setItem(clave, "1"); } catch { /* opcional */ }
        if (!vivo) return;
        qc.invalidateQueries({ queryKey: CLAVE_CREDITOS });
        if (r.concedido) {
          toast({ kind: "ok", title: `+${r.abonado ?? 0} créditos · bono diario`, description: (r.racha ?? 1) > 1 ? `Racha de ${r.racha} días. Saldo: ${r.saldo}.` : `Saldo: ${r.saldo}. Vuelve mañana para empezar una racha.` });
        }
      })
      .catch(() => { /* sin migración o sin red: se reintenta en la próxima carga */ });
    return () => { vivo = false; };
  }, [status, user?.sub, toast, qc]);
  return null;
}

/* ---------------------------------------------------------------- piezas */

export function BarraCreditos({ saldo, tope, compacta = false }: { saldo: number; tope: number; compacta?: boolean }) {
  const pct = Math.max(0, Math.min(100, tope ? Math.round((saldo / tope) * 100) : 0));
  return (
    <div className="grid gap-1.5">
      <div className="barra-creditos" role="progressbar" aria-valuemin={0} aria-valuemax={tope} aria-valuenow={saldo} aria-label={`Créditos: ${saldo} de ${tope}`} style={compacta ? { height: 6 } : undefined}>
        <span style={{ width: pct + "%" }} />
      </div>
      {!compacta && <div className="flex justify-between small muted num"><span>{saldo} / {tope} créditos</span><span>{pct}%</span></div>}
    </div>
  );
}

function Cuenta({ hasta }: { hasta: string }) {
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 30_000); return () => clearInterval(t); }, []);
  const ms = Math.max(0, new Date(hasta).getTime() - ahora);
  const h = Math.floor(ms / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000);
  return <span className="num">{h} h {m} min</span>;
}

function PanelSaldo({ r }: { r: ResumenCreditos }) {
  const qc = useQueryClient();
  const { toast } = useFeedback();
  const [cargando, setCargando] = useState(false);
  const reclamar = async () => {
    setCargando(true);
    try {
      const x = await api<{ concedido: boolean; abonado?: number }>("/int/creditos/bono", { method: "POST", auth: true, body: {} });
      toast(x.concedido ? { kind: "ok", title: `+${x.abonado ?? 0} créditos` } : { kind: "info", title: "Ya reclamaste el bono de hoy" });
      qc.invalidateQueries({ queryKey: CLAVE_CREDITOS });
    } catch (e: any) { toast({ kind: "error", title: "No se pudo reclamar", description: e?.code }); }
    finally { setCargando(false); }
  };
  return (
    <section className="panel panel-pad grid gap-5" data-testid="creditos-saldo">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow mb-2">Tus créditos</div>
          <div className="flex items-baseline gap-2"><span className="d-1 num">{r.ilimitado ? "∞" : r.saldo}</span>{!r.ilimitado && <span className="muted">/ {r.tope}</span>}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="tag tag-aviso">Racha: {r.racha} {r.racha === 1 ? "día" : "días"}</span>
          {r.descuento_creditos > 0 && <span className="tag tag-ok">-{r.descuento_creditos}% en costes</span>}
        </div>
      </div>
      {!r.ilimitado && <BarraCreditos saldo={r.saldo} tope={r.tope} />}
      <div className="grid gap-3 sm:grid-cols-[1fr_auto] items-center">
        <p className="small muted">
          {r.bono_hoy
            ? <>Bono de hoy reclamado. El próximo (<b className="num">+{r.proximo_bono.creditos}</b>) llega en <Cuenta hasta={r.proximo_bono.en} />. Entra cada día para subir la racha (+2 por día, hasta +12).</>
            : <>Tienes el bono diario disponible: <b className="num">+{r.bono_base}</b> créditos más el extra de racha.</>}
        </p>
        {!r.bono_hoy && <button className="btn btn-rojo" onClick={reclamar} disabled={cargando} data-testid="reclamar-bono">{cargando ? "Reclamando…" : "Reclamar bono"}</button>}
      </div>
    </section>
  );
}

function PanelPlan({ r }: { r: ResumenCreditos }) {
  const periodo = r.plan.periodo === "mo" ? "Mensual" : r.plan.periodo === "yr" ? "Anual" : r.plan.periodo === "one_time" ? "Pago único" : null;
  return (
    <section className="panel panel-pad grid gap-4 content-start" data-testid="creditos-plan">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="eyebrow mb-2">Plan actual</div>
          <div className="d-2">{r.plan.nombre}</div>
        </div>
        <span className={"tag " + (r.plan.activo ? "tag-ok" : "")}>{r.plan.activo ? "Activo" : "Gratis"}</span>
      </div>
      <dl className="grid grid-cols-2 gap-3 small">
        <div><dt className="muted">Facturación</dt><dd className="m-0">{periodo || "—"}</dd></div>
        <div><dt className="muted">Bono diario</dt><dd className="m-0 num">+{r.bono_base}</dd></div>
        <div><dt className="muted">Tope de créditos</dt><dd className="m-0 num">{r.ilimitado ? "Ilimitado" : r.tope}</dd></div>
        <div><dt className="muted">{r.plan.recurrente ? "Renovación" : "Caducidad"}</dt><dd className="m-0">{fechaDb(r.plan.caduca)?.toLocaleDateString("es") || "—"}</dd></div>
      </dl>
      <p className="small">{textoRenovacion(r.plan)}</p>
      <div className="grid gap-2">
        <div className="eyebrow">Descuentos</div>
        <ul className="grid gap-2">
          {descuentosPlan(r).map((d) => (
            <li key={d.titulo} className="descuento"><strong className="small">{d.titulo}</strong><span className="small muted">{d.detalle}</span></li>
          ))}
        </ul>
      </div>
      <Link href="/perfil/membresia" className="link-arrow">{r.plan.activo ? "Gestionar plan" : "Ver planes"} →</Link>
    </section>
  );
}

function PanelCostes({ r }: { r: ResumenCreditos }) {
  return (
    <section className="panel panel-pad grid gap-3 content-start">
      <div className="eyebrow">Qué cuesta cada acción</div>
      <ul className="grid gap-2 small">
        {Object.entries(r.costes).map(([k, c]) => (
          <li key={k} className="flex items-center justify-between gap-3">
            <span>{NOMBRE_ACCION[k] || k}</span>
            <span className="num">{c.final < c.base && <s className="muted mr-1.5">{c.base}</s>}{c.final === 0 ? "Gratis" : c.final}</span>
          </li>
        ))}
      </ul>
      <p className="small muted">Si algo falla después del cobro, los créditos se devuelven solos.</p>
    </section>
  );
}

type EstadoYoutube = { conectado: boolean; canal: { id: string; titulo: string; desde: string } | null; subidas_hoy: number; limite_dia: number; publicados: { clip_id: string; video_id: string; titulo: string; privacidad: string; creado: string }[]; vidiq: boolean; transcripcion_auto: boolean };

export function useYoutube() {
  const { status } = useAuth();
  return useApi<EstadoYoutube>(status === "autenticado" ? "/int/youtube/estado" : null, { auth: true });
}

export function PanelYoutube() {
  const q = useYoutube();
  const { toast, confirm } = useFeedback();
  const [ocupado, setOcupado] = useState(false);
  const conectar = async () => {
    setOcupado(true);
    try { const r = await api<{ url: string }>("/int/youtube/conectar", { method: "POST", auth: true, body: {} }); window.location.assign(r.url); }
    catch (e: any) { toast({ kind: "error", title: "No se pudo iniciar la conexión", description: e?.code }); setOcupado(false); }
  };
  const desconectar = async () => {
    if (!(await confirm({ title: "¿Desconectar YouTube?", description: "Revocamos el permiso de subida. Puedes volver a conectar cuando quieras.", confirmLabel: "Desconectar", danger: true }))) return;
    await api("/int/youtube/desconectar", { method: "POST", auth: true, body: {} }).catch(() => null);
    q.refetch();
  };
  return (
    <section className="panel panel-pad grid gap-4 content-start" data-testid="creditos-youtube">
      <div className="flex items-center justify-between gap-2">
        <div className="eyebrow">Publicación en YouTube</div>
        {q.data && <span className={"tag " + (q.data.conectado ? "tag-ok" : "")}>{q.data.conectado ? "Conectado" : "Sin conectar"}</span>}
      </div>
      {q.isLoading ? <Skel h={40} n={2} /> : q.error ? <ErrorBox error={q.error} what="el estado de YouTube" /> : q.data && (
        <>
          {q.data.conectado ? (
            <p className="small">Canal: <strong>{q.data.canal?.titulo}</strong> · {q.data.subidas_hoy}/{q.data.limite_dia} publicaciones hoy.</p>
          ) : (
            <p className="small muted">Conecta tu canal para publicar tus clips subidos con título, descripción y etiquetas optimizadas por vidIQ. Solo pedimos permiso para subir vídeos.</p>
          )}
          <div className="flex flex-wrap gap-2">
            {q.data.conectado
              ? <><Link href="/clips" className="btn btn-sm btn-rojo">Elegir clip</Link><button className="btn btn-sm btn-ghost" onClick={desconectar}>Desconectar</button></>
              : <button className="btn btn-sm btn-rojo" onClick={conectar} disabled={ocupado} data-testid="youtube-conectar">{ocupado ? "Abriendo Google…" : "Conectar YouTube"}</button>}
          </div>
          {q.data.publicados.length > 0 && (
            <ul className="grid gap-1.5 small">
              {q.data.publicados.slice(0, 5).map((v) => (
                <li key={v.video_id} className="flex justify-between gap-2"><a href={"https://youtu.be/" + v.video_id} target="_blank" rel="noopener noreferrer" className="truncate hover:text-white">{v.titulo}</a><span className="muted shrink-0">{v.privacidad === "public" ? "Público" : v.privacidad === "unlisted" ? "Oculto" : "Privado"}</span></li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function Movimientos({ r }: { r: ResumenCreditos }) {
  if (!r.movimientos.length) return null;
  return (
    <section className="panel panel-pad grid gap-3">
      <div className="eyebrow">Últimos movimientos</div>
      <ul className="grid gap-1">
        {r.movimientos.map((m, i) => (
          <li key={i} className="row grid-cols-[1fr_auto_auto] small" style={{ padding: "0.55rem 0.25rem" }}>
            <span>{textoMotivo(m.motivo)}</span>
            <span className="muted">{fechaDb(m.creado)?.toLocaleString("es", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
            <span className="num" style={{ color: m.delta >= 0 ? "var(--ok)" : "#ff5468" }}>{m.delta > 0 ? "+" : ""}{m.delta}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Pestaña /perfil/creditos. */
export function PanelCreditos() {
  const q = useApi<ResumenCreditos>("/int/creditos", { auth: true });
  const { toast } = useFeedback();
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const yt = p.get("youtube");
    if (!yt) return;
    const t: Record<string, [any, string]> = { conectado: ["ok", "YouTube conectado"], cancelado: ["info", "Conexión con YouTube cancelada"], error: ["error", "No se pudo conectar YouTube"] };
    const [kind, title] = t[yt] || t.error;
    toast({ kind, title, description: p.get("motivo") || undefined });
    window.history.replaceState(null, "", window.location.pathname);
  }, [toast]);
  if (q.isLoading) return <div className="wrap"><Skel h={140} n={2} /></div>;
  if (q.error || !q.data) return <div className="wrap"><ErrorBox error={q.error} what="tus créditos" onRetry={() => q.refetch()} /></div>;
  const r = q.data;
  return (
    <div className="wrap grid gap-5 lg:grid-cols-[1.4fr_1fr] items-start" data-testid="perfil-creditos">
      <div className="grid gap-5">
        <PanelSaldo r={r} />
        <div className="grid gap-5 md:grid-cols-2">
          <PanelCostes r={r} />
          <PanelYoutube />
        </div>
        <Movimientos r={r} />
      </div>
      <PanelPlan r={r} />
    </div>
  );
}

/* ---------------------------------------------------------------- publicar un clip */

type Sugerencia = { aviso?: string | null; titulos: string[]; descripcion: string; etiquetas: string[]; palabras_clave: { kw: string; motivo: string }[]; transcripcion: string; formato: "short" | "long"; fuente: string; cobrado: number };

const ERRORES_YT: Record<string, string> = {
  creditos_insuficientes: "No tienes créditos suficientes. Reclama tu bono diario o mejora tu plan.",
  youtube_no_conectado: "Conecta tu canal de YouTube en Perfil → Créditos.",
  youtube_reconectar: "Google revocó el permiso. Vuelve a conectar YouTube.",
  clip_largo_pega_transcripcion: "No se pudo transcribir el clip automáticamente: pulsa «Transcribir audio» o escribe un resumen.",
  clip_sin_audio: "El clip no tiene voz ni audio audible: escribe un resumen corto (o déjalo vacío) y optimiza igual.",
  video_no_disponible: "No se pudo descargar el vídeo del clip. Reintenta en unos segundos.",
  audio_demasiado_largo: "El audio es demasiado largo para transcribirlo.",
  falta_HF_TOKEN: "La transcripción automática no está configurada en el servidor.",
  falta_VIDIQ_MCP_TOKEN: "vidIQ no está configurado en el servidor.",
  vidiq_tope_diario: "Se alcanzó el límite diario de análisis con vidIQ. Inténtalo mañana.",
  limite_subidas_dia: "Has llegado al límite diario de publicaciones en YouTube.",
  youtube_cuota_o_permiso: "YouTube rechazó la subida (cuota diaria del proyecto o permisos).",
};
const precio = (n: number | undefined) => (n == null ? "…" : n === 0 ? "gratis" : `${n} créditos`);
const msg = (e: any) => ERRORES_YT[e?.code] || "Error: " + (e?.code || "desconocido");

export function PublicarYoutube({ clip, abierto, onCerrar }: { clip: { id: string; titulo: string | null; duracion?: number | null; video?: string | null }; abierto: boolean; onCerrar: () => void }) {
  const yt = useYoutube();
  const cr = useApi<ResumenCreditos>(abierto ? "/int/creditos" : null, { auth: true });
  const qc = useQueryClient();
  const [transcripcion, setTranscripcion] = useState("");
  const [palabra, setPalabra] = useState("");
  const [sug, setSug] = useState<Sugerencia | null>(null);
  const [titulo, setTitulo] = useState(clip.titulo || "");
  const [descripcion, setDescripcion] = useState("");
  const [etiquetas, setEtiquetas] = useState("");
  const [privacidad, setPrivacidad] = useState<"private" | "unlisted" | "public">("private");
  const [fase, setFase] = useState<"editar" | "transcribiendo" | "optimizando" | "subiendo" | "hecho">("editar");
  const [progreso, setProgreso] = useState("");
  const [error, setError] = useState("");
  const [video, setVideo] = useState<string | null>(null);
  const costes = cr.data?.costes;

  // Clips grandes: el navegador extrae el audio (WAV 16 kHz) y solo se envía eso a Whisper.
  const transcribirAudio = async () => {
    if (!clip.video) { setError("Este clip no tiene archivo de vídeo en VANTS."); return; }
    setFase("transcribiendo"); setError("");
    try {
      setProgreso("Extrayendo el audio del clip…");
      const { wav, segundos } = await extraerAudioWav(clip.video);
      setProgreso(`Transcribiendo ${Math.round(segundos)} s de audio con Whisper…`);
      const r = await api<{ transcripcion: string }>("/int/youtube/transcribir?clip_id=" + encodeURIComponent(clip.id), { method: "POST", auth: true, body: wav, contentType: "audio/wav" });
      setTranscripcion(r.transcripcion);
    } catch (e: any) { setError(msg(e?.code ? e : { code: e?.message })); }
    finally { setFase("editar"); setProgreso(""); qc.invalidateQueries({ queryKey: CLAVE_CREDITOS }); }
  };

  const optimizar = async () => {
    setFase("optimizando"); setError("");
    try {
      const r = await api<Sugerencia>("/int/youtube/optimizar", { method: "POST", auth: true, body: { clip_id: clip.id, transcripcion: transcripcion.trim() || undefined, palabra_clave: palabra.trim() || undefined } });
      setSug(r); setTitulo(r.titulos[0] || titulo); setDescripcion(r.descripcion); setEtiquetas(r.etiquetas.join(", "));
      if (!transcripcion && r.transcripcion) setTranscripcion(r.transcripcion);
    } catch (e: any) { setError(msg(e)); }
    finally { setFase("editar"); qc.invalidateQueries({ queryKey: CLAVE_CREDITOS }); }
  };
  const subir = async () => {
    setFase("subiendo"); setError("");
    try {
      const r = await api<{ url: string }>("/int/youtube/subir", { method: "POST", auth: true, body: { clip_id: clip.id, titulo, descripcion, etiquetas: etiquetas.split(",").map((t) => t.trim()).filter(Boolean), privacidad, formato: sug?.formato || (clip.duracion && clip.duracion <= 60 ? "short" : "long") } });
      setVideo(r.url); setFase("hecho"); yt.refetch();
    } catch (e: any) { setError(msg(e)); setFase("editar"); }
    finally { qc.invalidateQueries({ queryKey: CLAVE_CREDITOS }); }
  };
  const caracteresTags = etiquetas.split(",").map((t) => t.trim()).filter(Boolean).join(",").length;

  return (
    <Dialog open={abierto} onOpenChange={(o) => { if (!o) onCerrar(); }}>
      <DialogContent className="max-w-2xl w-[calc(100vw-1.5rem)] max-h-[90vh] overflow-y-auto overflow-x-hidden" data-testid="publicar-youtube">
        <DialogHeader>
          <DialogTitle>Publicar en YouTube</DialogTitle>
          <DialogDescription>Analiza el clip con vidIQ, revisa el resultado y publícalo en tu canal.</DialogDescription>
        </DialogHeader>
        {cr.data && !cr.data.ilimitado && <BarraCreditos saldo={cr.data.saldo} tope={cr.data.tope} />}
        {yt.data && !yt.data.conectado ? (
          <div className="grid gap-3"><p className="small">Primero conecta tu canal de YouTube.</p><PanelYoutube /></div>
        ) : fase === "hecho" && video ? (
          <div className="grid gap-3 justify-items-start">
            <span className="tag tag-ok">Publicado</span>
            <p className="small">YouTube está procesando el vídeo. Puede tardar unos minutos en estar disponible.</p>
            <a href={video} target="_blank" rel="noopener noreferrer" className="btn btn-rojo">Abrir en YouTube</a>
          </div>
        ) : (
          <div className="grid gap-4 min-w-0">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,180px)] min-w-0">
              <div className="field min-w-0">
                <label htmlFor="yt-trans">Transcripción o resumen (opcional)</label>
                <textarea id="yt-trans" className="input w-full" style={{ minHeight: 90 }} value={transcripcion} onChange={(e) => setTranscripcion(e.target.value)} placeholder="Lo que se dice o pasa en el clip…" />
                {yt.data?.transcripcion_auto && clip.video && !transcripcion.trim() && (
                  <button type="button" className="link-arrow justify-self-start mt-1" onClick={transcribirAudio} disabled={fase !== "editar"} data-testid="yt-transcribir">
                    {fase === "transcribiendo" ? progreso || "Transcribiendo…" : `🎙 Transcribir audio del clip · ${precio(costes?.transcribir.final)}`}
                  </button>
                )}
              </div>
              <div className="field content-start min-w-0">
                <label htmlFor="yt-kw">Palabra clave semilla</label>
                <input id="yt-kw" className="input w-full" value={palabra} onChange={(e) => setPalabra(e.target.value)} placeholder="p. ej. valorant clutch" />
              </div>
            </div>
            <button className="btn w-full" onClick={optimizar} disabled={fase !== "editar"} data-testid="yt-optimizar">
              {fase === "optimizando" ? "Analizando con vidIQ…" : `Optimizar con vidIQ · ${precio(costes?.optimizar_vidiq.final)}`}
            </button>
            {sug?.aviso === "sin_transcripcion" && <p className="small muted">Optimizado sin transcripción, a partir del título, el juego y la palabra clave. Para afinarlo, transcribe el audio o escribe un resumen y vuelve a optimizar.</p>}
            {sug && (
              <div className="grid gap-2 min-w-0">
                <div className="eyebrow">Títulos sugeridos</div>
                <div className="flex flex-wrap gap-1.5">
                  {sug.titulos.map((t) => <button key={t} type="button" className={"tag " + (t === titulo ? "tag-rojo" : "")} style={{ height: "auto", padding: "4px 10px", textAlign: "left" }} onClick={() => setTitulo(t)}>{t}</button>)}
                </div>
                {sug.palabras_clave.length > 0 && <p className="small muted">Palabras clave: {sug.palabras_clave.map((k) => k.kw).join(" · ")}</p>}
              </div>
            )}
            <div className="field">
              <label htmlFor="yt-titulo">Título <span className="num">({titulo.length}/100)</span></label>
              <input id="yt-titulo" className="input" maxLength={100} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="yt-desc">Descripción</label>
              <textarea id="yt-desc" className="input" style={{ minHeight: 130 }} maxLength={5000} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="yt-tags">Etiquetas (separadas por coma) <span className="num">({caracteresTags}/500)</span></label>
              <input id="yt-tags" className="input" value={etiquetas} onChange={(e) => setEtiquetas(e.target.value)} />
            </div>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="field">
                <label htmlFor="yt-priv">Visibilidad</label>
                <select id="yt-priv" className="input" value={privacidad} onChange={(e) => setPrivacidad(e.target.value as any)}>
                  <option value="private">Privado</option><option value="unlisted">Oculto</option><option value="public">Público</option>
                </select>
              </div>
              <button className="btn btn-rojo" onClick={subir} disabled={fase !== "editar" || titulo.trim().length < 3} data-testid="yt-subir">
                {fase === "subiendo" ? "Subiendo a YouTube…" : `Publicar · ${precio(costes?.subir_youtube.final)}`}
              </button>
            </div>
          </div>
        )}
        {error && <p className="small" role="alert" style={{ color: "#ff5468" }}>{error}</p>}
      </DialogContent>
    </Dialog>
  );
}
