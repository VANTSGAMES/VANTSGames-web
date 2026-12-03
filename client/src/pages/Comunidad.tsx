import { useState } from "react";
import { Link, useParams, useSearch } from "wouter";
import { useApi } from "@/lib/useApi";
import type { Article, Paged, YtVideo, Creator } from "@/lib/api";
import { PageHead, Section, Empty, Skel, ErrorBox, AuthGate, GameTag } from "@/components/ui-vants";
import { VideoTile } from "@/components/domain";
import { AlertaLiveRoja, DirectosComunidad, useDirectosLive } from "@/components/DirectosLive";
import type { LiveChannelItem } from "@/lib/liveStreams";
import { fecha, gameLabel, hace } from "@/lib/format";
import { JUEGOS } from "@/lib/juegos";
import { MiBiblioteca, ClipsComunidad, GuiaLauncher } from "./MisClips";
import { TorneosLista, UpsellPlan } from "./Torneos";
import { TiendaContenido } from "./Tienda";
import { MisInscripciones } from "./Vants";
import { useMembresia } from "@/lib/useMembresia";

/* ---------------- Clips ---------------- */
const CLIP_TABS = [
  { to: "/clips", l: "Destacados" },
  { to: "/clips/recientes", l: "Recientes" },
  { to: "/clips/juego", l: "Por videojuego" },
];

function ClipTabs({ actual }: { actual: string }) {
  return <div className="tabs mb-6" role="tablist">{CLIP_TABS.map((t) => <Link key={t.to} href={t.to} role="tab" className="tab" aria-selected={actual === t.to}>{t.l}</Link>)}</div>;
}

function Destacados() {
  const q = useApi<any>("/api/clips/featured");
  const items: any[] = q.data?.clips || q.data?.data || [];
  if (q.isLoading) return <Skel h={160} n={1} />;
  if (q.error || items.length === 0)
    return <Empty code={"clips · " + (q.error?.code || "0")} title="La vitrina de clips destacados está vacía" text="Los clips destacados los selecciona la organización y los publica el servicio de clips (VANTS-Clipper). Mientras tanto puedes ver los clips más recientes." action={<Link href="/clips/recientes" className="link-arrow">Ver recientes →</Link>} />;
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((c: any) => (
        <figure key={c.id} className="grid gap-2" data-testid={"clip-" + c.id}>
          <video src={c.video} poster={c.thumb || undefined} controls preload="none" playsInline className="w-full aspect-video bg-[var(--grafito)] object-cover" />
          <figcaption className="grid gap-1">
            <span className="flex gap-2 items-center"><GameTag g={c.juego} />{c.dur ? <span className="num muted text-xs">{c.dur}s</span> : null}</span>
            <strong className="text-sm">{c.titulo}</strong>
            <span className="muted text-xs">{c.nick || c.username}{c.fecha ? " · " + hace(c.fecha) : ""}</span>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

function Recientes({ filtro, silencioso = false }: { filtro?: string; silencioso?: boolean }) {
  const q = useApi<{ videos: YtVideo[]; canal?: { titulo: string } }>("/api/youtube/ultimos");
  let v = q.data?.videos || [];
  const CLAVES: Record<string, RegExp> = {
    valorant: /valorant|reyna|jett|phoenix|fade|sova|omen/i,
    cs2: /\bcs2\b|counter[- ]?strike|\bcs\b/i,
    fortnite: /fortnite/i,
    fc27: /\bfc\s?2[0-9]\b|\bfc\b|fifa/i,
    freefire: /free ?fire/i,
    lol: /\blol\b|league of legends/i,
    wildrift: /wild ?rift/i,
  };
  if (filtro && CLAVES[filtro]) v = v.filter((x) => CLAVES[filtro].test(x.titulo));
  if (q.isLoading) return silencioso ? null : <Skel h={160} n={1} />;
  if (q.error) return silencioso ? null : <ErrorBox error={q.error} what="los clips" onRetry={() => q.refetch()} />;
  if (v.length === 0) return silencioso ? null : <Empty code={"clips · " + (filtro || "0")} title={filtro ? "No hay clips de " + gameLabel(filtro) + " todavía" : "Todavía no hay clips"} />;
  return (
    <>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{v.map((x) => <VideoTile key={x.id} v={x} />)}</div>
      {q.data?.canal && <p className="small muted mt-6">Fuente: canal de YouTube «{q.data.canal.titulo}».</p>}
    </>
  );
}

export function Clips({ vista, embedded = false }: { vista: "destacados" | "recientes" | "juego"; embedded?: boolean }) {
  const [vistaLocal, setVistaLocal] = useState<"destacados" | "recientes" | "juego">(vista);
  const [juego, setJuego] = useState("valorant");
  const mem = useMembresia();
  const vistaActiva = embedded ? vistaLocal : vista;
  const actual = vistaActiva === "destacados" ? "/clips" : vistaActiva === "recientes" ? "/clips/recientes" : "/clips/juego";
  return (
    <>
      {!embedded && (
        <PageHead eyebrow="Clips" title={<>Las mejores <span style={{ color: "var(--rojo)" }}>jugadas</span></>} lead="Clips de la comunidad VANTS, grabados y subidos desde el launcher VANTS PC." actions={<Link href="/clips/publicar" className="btn btn-sm">Cómo publicar</Link>} />
      )}
      {mem.sinPlan && <div className="wrap pb-2"><UpsellPlan motivo="clips" /></div>}
      <div className="wrap">
        {embedded ? (
          <div className="tabs mb-6" role="tablist">
            <button type="button" role="tab" className="tab" aria-selected={vistaActiva === "destacados"} onClick={() => setVistaLocal("destacados")}>Destacados</button>
            <button type="button" role="tab" className="tab" aria-selected={vistaActiva === "recientes"} onClick={() => setVistaLocal("recientes")}>Recientes</button>
            <button type="button" role="tab" className="tab" aria-selected={vistaActiva === "juego"} onClick={() => setVistaLocal("juego")}>Por videojuego</button>
          </div>
        ) : (
          <ClipTabs actual={actual} />
        )}
        {vistaActiva === "destacados" && <><Destacados /><div className="mt-10"><ClipsComunidad /></div></>}
        {vistaActiva === "recientes" && <><ClipsComunidad /><Recientes /></>}
        {vistaActiva === "juego" && (
          <>
            <div className="flex flex-wrap gap-1.5 mb-6" role="group" aria-label="Juego">
              {JUEGOS.map((j) => (
                <button
                  key={j.slug}
                  className={"btn btn-sm " + (juego === j.slug ? "btn-rojo" : "btn-ghost")}
                  aria-pressed={juego === j.slug}
                  onClick={() => setJuego(j.slug)}
                  data-testid={"clips-juego-" + j.slug}
                >
                  {j.label}
                </button>
              ))}
            </div>
            <ClipsComunidad juego={juego} mostrarVacio />
            <Recientes filtro={juego} silencioso />
          </>
        )}
      </div>
    </>
  );
}

export function ClipsPrivado({ vista }: { vista: "publicar" | "biblioteca" }) {
  return (
    <>
      <PageHead
        eyebrow="Clips"
        title={vista === "publicar" ? "Publicar clip" : "Mi biblioteca"}
        lead={vista === "publicar" ? "Los clips se graban y se suben desde VANTS PC. Así funciona." : "Tus clips subidos a VANTS: desde el launcher VANTS PC y desde la web."}
        actions={vista === "publicar" ? <Link href="/clips/biblioteca" className="btn btn-sm">Mi biblioteca</Link> : <Link href="/clips/publicar" className="btn btn-sm btn-rojo">Cómo publicar</Link>}
      />
      <AuthGate what={vista === "publicar" ? "la publicación de clips" : "tu biblioteca"}>
        <div className="wrap grid gap-10">
          {vista === "publicar" && <GuiaLauncher />}
          <MiBiblioteca />
        </div>
      </AuthGate>
    </>
  );
}

/* ---------------- Noticias ---------------- */
export function Noticias() {
  const [pag, setPag] = useState(1);
  const q = useApi<{ data: Paged<Article> }>(`/api/articles?pag=${pag}&porPagina=12`);
  const d = q.data?.data;
  return (
    <>
      <PageHead eyebrow="Noticias y anuncios" title="Noticias" lead="Anuncios oficiales del circuito VANTS." />
      <div className="wrap">
        {q.isLoading ? <Skel /> : q.error ? <ErrorBox error={q.error} what="las noticias" /> : !d || d.items.length === 0 ? (
          <Empty code="noticias · 0" title="Todavía no hay noticias publicadas" text="Las noticias las publica la organización desde el panel interno." />
        ) : (
          <div className="grid-auto grid md:grid-cols-2 lg:grid-cols-3">
            {d.items.map((a) => (
              <Link key={a.slug} href={"/noticias/" + a.slug} className="p-6 grid gap-3 hover:bg-[var(--grafito-2)] transition-colors" data-testid={"card-noticia-" + a.slug}>
                <div className="flex gap-2 small muted num">{fecha(a.publicado_at, { day: "2-digit", month: "short", year: "numeric" })}{a.game && <span className="tag">{gameLabel(a.game)}</span>}</div>
                <h2 className="d-3">{a.titulo}</h2>
                {a.resumen && <p className="small muted line-clamp-3">{a.resumen}</p>}
              </Link>
            ))}
          </div>
        )}
        {d && d.total > 12 && <div className="flex gap-2 mt-4"><button className="btn btn-sm" disabled={pag <= 1} onClick={() => setPag(pag - 1)}>Anterior</button><button className="btn btn-sm" disabled={pag * 12 >= d.total} onClick={() => setPag(pag + 1)}>Siguiente</button></div>}
      </div>
    </>
  );
}

export function NoticiaDetalle() {
  const { slug } = useParams<{ slug: string }>();
  const q = useApi<{ data: Article }>("/api/articles/" + slug);
  if (q.isLoading) return <div className="wrap py-16"><Skel n={4} /></div>;
  if (q.error) return <div className="wrap py-16"><Empty code="404 · noticia" title="Esta noticia no existe" action={<Link href="/noticias" className="link-arrow">Ver noticias →</Link>} /></div>;
  const a = q.data!.data;
  return (
    <article className="wrap py-14" style={{ maxWidth: 820 }}>
      <Link href="/noticias" className="link-arrow mb-6">← Noticias</Link>
      <div className="small muted num mb-3">{fecha(a.publicado_at, { day: "2-digit", month: "long", year: "numeric" })}{a.autor ? " · " + a.autor : ""}</div>
      <h1 className="d-1">{a.titulo}</h1>
      {a.resumen && <p className="lead mt-5">{a.resumen}</p>}
      {a.cuerpo && <div className="mt-8 grid gap-4" style={{ color: "var(--gris-1)", whiteSpace: "pre-line" }}>{a.cuerpo}</div>}
    </article>
  );
}

/* ---------------- Twitch y Kick en vivo / creadores ---------------- */
export function EnVivo() {
  const { liveChannels } = useDirectosLive();
  const [watching, setWatching] = useState<LiveChannelItem | null>(null);
  return (
    <>
      <PageHead
        eyebrow="Twitch y Kick en vivo"
        title={<>En <span style={{ color: "var(--rojo)" }}>directo</span></>}
        lead="Canales registrados de la comunidad VANTS emitiendo en directo en Twitch y Kick. Haz clic para verlo aquí en VANTS o ir directamente a su canal."
      />
      <div className="wrap grid gap-6">
        <AlertaLiveRoja channels={liveChannels} context="comunidad" onWatchInVants={(s) => setWatching(s)} />
        <DirectosComunidad activeStream={watching} onSelectStream={setWatching} />
      </div>
    </>
  );
}

export function Creadores() {
  const q = useApi<{ creadores: Creator[] }>("/api/twitch/creadores");
  return (
    <>
      <PageHead eyebrow="Creadores" title="Creadores destacados" lead="Canales de Twitch registrados en VANTS." />
      <div className="wrap">
        {q.isLoading ? <Skel n={2} /> : q.error ? <ErrorBox error={q.error} what="los creadores" /> : (q.data?.creadores || []).length === 0 ? (
          <Empty code="creadores · 0" title="Aún no hay creadores registrados" />
        ) : (
          <div className="grid-auto grid sm:grid-cols-2 lg:grid-cols-4">
            {q.data!.creadores.map((c) => (
              <a key={c.canal} href={"https://www.twitch.tv/" + c.canal} target="_blank" rel="noopener noreferrer" className="p-5 flex items-center gap-4 hover:bg-[var(--grafito-2)] transition-colors" data-testid={"creador-" + c.canal}>
                {c.perfil ? <img src={c.perfil} alt="" width={56} height={56} className="rounded-full" loading="lazy" /> : null}
                <div><div className="d-3">{c.canal}</div>{c.enVivo ? <span className="tag tag-rojo mt-1"><span className="dot-live" /> En vivo</span> : <span className="tag mt-1">Desconectado</span>}</div>
              </a>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

export function Eventos() {
  return (
    <>
      <PageHead eyebrow="Eventos" title="Eventos" lead="Quedadas, showmatches y eventos de comunidad de VANTS." />
      <div className="wrap"><Empty code="eventos · 0" title="No hay eventos programados" text="Los eventos se anuncian en Noticias y en el Discord oficial cuando la organización los confirma." action={<Link href="/noticias" className="link-arrow">Ver anuncios →</Link>} /></div>
    </>
  );
}

type ComunidadTab = "envivo" | "clips" | "torneos" | "tienda";

function readInitialComunidadTab(search: string): ComunidadTab {
  const sp = new URLSearchParams(search || (typeof window !== "undefined" ? window.location.search : ""));
  const fromQuery = sp.get("tab");
  if (fromQuery === "envivo" || fromQuery === "torneos" || fromQuery === "tienda" || fromQuery === "clips") return fromQuery;
  if (typeof window !== "undefined" && window.location.hash.includes("?")) {
    const hashSp = new URLSearchParams(window.location.hash.split("?")[1] || "");
    const fromHash = hashSp.get("tab");
    if (fromHash === "envivo" || fromHash === "torneos" || fromHash === "tienda" || fromHash === "clips") return fromHash;
  }
  return "envivo";
}

export function Comunidad() {
  const search = useSearch();
  const [tab, setTab] = useState<ComunidadTab>(() => readInitialComunidadTab(search));
  const { liveChannels, liveCount } = useDirectosLive();
  const [watching, setWatching] = useState<LiveChannelItem | null>(null);

  const handleWatchInVants = (stream: LiveChannelItem) => {
    setWatching(stream);
    setTab("envivo");
  };

  return (
    <>
      <PageHead
        eyebrow="Comunidad"
        title={<>Connect<span style={{ color: "var(--rojo)" }}>.</span></>}
        lead="Directos de Twitch y Kick en vivo, tus clips privados, torneos del circuito y tienda oficial en un solo lugar."
      />
      {liveChannels.length > 0 && (
        <div className="wrap mb-6">
          <AlertaLiveRoja
            channels={liveChannels}
            context="comunidad"
            onWatchInVants={handleWatchInVants}
          />
        </div>
      )}
      <div className="wrap mb-6">
        <div className="tabs" role="tablist" aria-label="Secciones de Comunidad">
          <button
            type="button"
            role="tab"
            className="tab flex items-center gap-2"
            aria-selected={tab === "envivo"}
            onClick={() => setTab("envivo")}
            data-testid="comunidad-tab-envivo"
          >
            {liveCount > 0 && <span className="dot-live" aria-hidden="true" />}
            <span>En vivo</span>
            {liveCount > 0 && (
              <span
                className="text-[11px] px-1.5 py-0.5 font-bold num"
                style={{ background: "rgba(255,13,46,.2)", color: "#ff5468", border: "1px solid rgba(255,13,46,.55)" }}
              >
                {liveCount}
              </span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            className="tab"
            aria-selected={tab === "clips"}
            onClick={() => setTab("clips")}
            data-testid="comunidad-tab-clips"
          >
            Mis clips
          </button>
          <button
            type="button"
            role="tab"
            className="tab"
            aria-selected={tab === "torneos"}
            onClick={() => setTab("torneos")}
            data-testid="comunidad-tab-torneos"
          >
            Torneos
          </button>
          <button
            type="button"
            role="tab"
            className="tab"
            aria-selected={tab === "tienda"}
            onClick={() => setTab("tienda")}
            data-testid="comunidad-tab-tienda"
          >
            Tienda
          </button>
        </div>
      </div>

      {tab === "envivo" && (
        <Section id="directos-comunidad" eyebrow="Twitch y Kick" title="Directos en vivo">
          <DirectosComunidad activeStream={watching} onSelectStream={setWatching} />
        </Section>
      )}

      {tab === "clips" && (
        <Section id="mis-clips-privados" eyebrow="Privado · Solo para ti" title="Mis clips">
          <AuthGate what="tus clips privados">
            <MiBiblioteca />
          </AuthGate>
        </Section>
      )}

      {tab === "torneos" && (
        <Section id="torneos-comunidad" eyebrow="Circuito VANTS" title="Torneos">
          <AuthGate what="los torneos">
            <div className="grid gap-10">
              <MisInscripciones />
              <TorneosLista embedded />
            </div>
          </AuthGate>
        </Section>
      )}

      {tab === "tienda" && (
        <Section id="tienda-comunidad" eyebrow="Merch oficial" title="Tienda">
          <AuthGate what="la tienda oficial">
            <TiendaContenido embedded />
          </AuthGate>
        </Section>
      )}
    </>
  );
}
