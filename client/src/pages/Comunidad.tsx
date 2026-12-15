import { useMemo, useState } from "react";
import { Link, useParams, useSearch } from "wouter";
import { useApi } from "@/lib/useApi";
import { assetUrl, pub, type Article, type Paged, type YtVideo, type Creator } from "@/lib/api";
import { PageHead, Section, Empty, Skel, ErrorBox, AuthGate, GameTag } from "@/components/ui-vants";
import { ComunidadNav } from "@/components/ComunidadNav";
import { VideoTile } from "@/components/domain";
import { AlertaLiveRoja, DirectosComunidad, ReproductorEnVivo, useDirectosLive } from "@/components/DirectosLive";
import type { LiveChannelItem } from "@/lib/liveStreams";
import { fecha, gameLabel, hace } from "@/lib/format";
import { JUEGOS } from "@/lib/juegos";
import { DISCORD_VANTS } from "./Juegos";
import { MiBiblioteca, ClipsComunidad, GuiaLauncher, type Clip } from "./MisClips";
import { TorneosLista, UpsellPlan } from "./Torneos";
import { TiendaContenido } from "./Tienda";
import { MisInscripciones } from "./Vants";
import { useMembresia } from "@/lib/useMembresia";
import "./perfil-ficha.css";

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
  const [modo, setModo] = useState<"todos" | "biblioteca" | "publicar">(vista === "publicar" ? "publicar" : "todos");
  return (
    <div className="wrap pn-wrap pt-6 pb-16" data-testid="clips-hero">
      <ComunidadNav actual="/clips" />
      <div className="pn-cfg-head mt-5 mb-6">
        <div>
          <h1 className="pn-cfg-title">CLIPS DE LA COMUNIDAD</h1>
          <p className="pn-cfg-sub">Comparte tus mejores jugadas, gestiona tu biblioteca y sube highlights con VANTS Clipper.</p>
        </div>
        <div className="pn-nav-bar" role="tablist" aria-label="Vistas de clips">
          <button
            type="button"
            role="tab"
            aria-selected={modo === "todos"}
            className={"pn-nav-pill cursor-pointer border-0 bg-transparent" + (modo === "todos" ? " on" : "")}
            onClick={() => setModo("todos")}
            data-testid="clips-btn-todos"
          >
            Todos los clips
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={modo === "biblioteca"}
            className={"pn-nav-pill cursor-pointer border-0 bg-transparent" + (modo === "biblioteca" ? " on" : "")}
            onClick={() => setModo("biblioteca")}
            data-testid="clips-btn-biblioteca"
          >
            Mi biblioteca
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={modo === "publicar"}
            className={"pn-nav-pill cursor-pointer border-0 bg-transparent" + (modo === "publicar" ? " on" : "")}
            onClick={() => setModo("publicar")}
            data-testid="clips-btn-crear"
          >
            Crear clip
          </button>
        </div>
      </div>

      <AuthGate what={vista === "publicar" ? "la publicación de clips" : "tu biblioteca"}>
        <div className="grid gap-10 pb-8">
          {modo === "publicar" && <GuiaLauncher />}
          <MiBiblioteca mostrarComunidad={modo === "todos"} />
        </div>
      </AuthGate>
    </div>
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

/* ---------------- Twitch y Kick en vivo (diseño nuevo «Live Streaming») ---------------- */
export function EnVivo() {
  const { liveChannels, liveCount } = useDirectosLive();
  const [watching, setWatching] = useState<LiveChannelItem | null>(null);
  const activo = watching || liveChannels[0] || null;
  const totalViewers = liveChannels.reduce((acc, c) => acc + (c.espectadores || 0), 0);

  return (
    <div className="wrap pt-6 pb-16 grid gap-5" data-testid="live-streaming-nuevo">
      <nav className="pn-nav-bar" aria-label="Secciones de transmisión">
        <span className="pn-nav-pill on" aria-current="page">En vivo</span>
        <Link href="/comunidad" className="pn-nav-pill">Comunidad</Link>
        <Link href="/torneos" className="pn-nav-pill">Torneos</Link>
        <Link href="/clips" className="pn-nav-pill">Clips</Link>
        <Link href="/agenda" className="pn-nav-pill">Agenda</Link>
      </nav>

      <div className="pn-cfg-head">
        <div>
          <h1 className="pn-cfg-title">LIVE STREAMING</h1>
          <p className="pn-cfg-sub">Canales oficiales y creadores del circuito VANTS transmitiendo en directo en Twitch y Kick.</p>
        </div>
        <span className="pn-cfg-pill">
          {liveCount > 0 ? `${liveCount} EN DIRECTO · ${totalViewers.toLocaleString("es-VE")} VIENDO` : "VANTS BROADCAST"}
        </span>
      </div>

      <div className="grid gap-5 xl:grid-cols-12 items-start">
        <div className="grid gap-5 xl:col-span-8">
          {activo ? (
            <div className="pn-caja overflow-hidden rounded-2xl border border-white/[0.08] bg-[#131622] p-4 grid gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-md text-xs font-extrabold uppercase tracking-wider bg-[#ff0d2e] text-white">LIVE</span>
                  <span className="text-xs font-bold text-[#14f1c9]">
                    {activo.espectadores ? `${activo.espectadores.toLocaleString("es-VE")} espectadores` : "En directo"}
                  </span>
                </div>
                <a href={activo.url} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-white/70 hover:text-white underline">
                  Abrir en {activo.plataforma === "kick" ? "Kick" : "Twitch"} ↗
                </a>
              </div>
              <ReproductorEnVivo channel={activo} onClose={() => setWatching(null)} />
            </div>
          ) : (
            <div
              className="rounded-2xl border border-white/[0.08] p-6 sm:p-8 min-h-[300px] flex flex-col justify-between"
              style={{
                background:
                  "radial-gradient(70% 70% at 80% 25%, rgba(255, 13, 46, 0.22), transparent 65%), radial-gradient(55% 60% at 20% 80%, rgba(20, 241, 201, 0.14), transparent 65%), #11131c",
              }}
            >
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-md text-[11px] font-extrabold uppercase tracking-wider bg-white/10 text-white/80">OFFLINE</span>
                <span className="text-xs font-semibold text-[#14f1c9]">VANTS BROADCAST · 1080p60</span>
              </div>
              <div className="my-6 max-w-lg">
                <h2 className="font-bold text-2xl text-white">Sin emisiones activas en este instante</h2>
                <p className="text-sm text-white/65 mt-2">
                  Vincula tu canal de Twitch o Kick en Configuración para aparecer aquí automáticamente cada vez que prendas directo.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link href="/perfil/ajustes" className="pn-cfg-btn sm">Vincular mi canal</Link>
                <Link href="/agenda" className="pn-cfg-btn ghost sm">Ver próximos partidos</Link>
              </div>
            </div>
          )}

          <div className="pn-caja pn-cfg-card">
            <div className="flex items-center justify-between gap-2">
              <h2 className="pn-cfg-h2">Canales de la comunidad</h2>
              <Link href="/perfil/ajustes" className="text-xs font-semibold text-[#14f1c9] hover:underline">Registrar canal →</Link>
            </div>
            <DirectosComunidad activeStream={watching} onSelectStream={setWatching} />
          </div>
        </div>

        <aside className="pn-caja pn-cfg-card xl:col-span-4">
          <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
            <div>
              <span className="pn-cfg-eyebrow">COMUNIDAD EN VIVO</span>
              <h2 className="pn-cfg-h2">Chat y Watch Party</h2>
            </div>
            <span className="pn-cfg-pill">{liveCount > 0 ? "ACTIVO" : "DISCORD"}</span>
          </div>
          <p className="pn-cfg-help">
            Comenta las partidas, coordina watch parties y recibe alertas al instante cuando un creador del circuito entra en vivo.
          </p>
          {liveChannels.length > 0 && (
            <div className="grid gap-2">
              {liveChannels.map((ch) => (
                <button
                  key={ch.key}
                  type="button"
                  onClick={() => setWatching(ch)}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0d0f16] px-3.5 py-2.5 text-left cursor-pointer hover:border-[#14f1c9]/50"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{ch.nombre || ch.canal}</div>
                    <div className="text-[11px] text-white/55 truncate">{ch.juego || ch.plataforma}</div>
                  </div>
                  <span className="text-[11px] font-bold text-[#ff3b52] shrink-0">VER</span>
                </button>
              ))}
            </div>
          )}
          <a
            href={DISCORD_VANTS}
            target="_blank"
            rel="noopener noreferrer"
            className="pn-cfg-btn w-full text-center"
          >
            Entrar al chat en Discord →
          </a>
        </aside>
      </div>
    </div>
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

function SocialVerified() {
  return (
    <svg width="13" height="13" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0">
      <circle cx="10" cy="10" r="8.5" fill="#7c3aed" />
      <path d="M6.5 10.2L8.9 12.6L13.8 7.6" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Comunidad() {
  const search = useSearch();
  const [tab, setTab] = useState<ComunidadTab>(() => readInitialComunidadTab(search));
  const { channels, liveChannels, liveCount, isLoading: loadingLive } = useDirectosLive();
  const [watching, setWatching] = useState<LiveChannelItem | null>(null);
  const jugadoresQ = useApi<{ jugadores: { pid: string; nick: string; avatar: string | null; fundador?: boolean }[] }>("/int/jugadores");
  const clipsQ = useApi<{ clips: Clip[] }>("/int/clips/comunidad");
  const ytQ = useApi<{ videos: YtVideo[] }>("/api/youtube/ultimos");

  const handleWatchInVants = (stream: LiveChannelItem) => {
    setWatching(stream);
    setTab("envivo");
  };

  // Canales destacados: primero los que están en vivo, luego los registrados de la comunidad (hasta 5 en la vitrina).
  const canalesVitrina = useMemo(() => {
    const vivos = channels.filter((c) => c.enVivo);
    const resto = channels.filter((c) => !c.enVivo);
    return [...vivos, ...resto].slice(0, 5);
  }, [channels]);

  const jugadores = jugadoresQ.data?.jugadores || [];
  const avatarLista = jugadores.slice(0, 6);
  const extraMiembros = Math.max(0, jugadores.length - avatarLista.length);

  // Últimos 4 clips reales: clips subidos de la comunidad + respaldo de YouTube oficial de VANTS.
  const ultimosClips = useMemo(() => {
    const items: { id: string; titulo: string; thumb: string | null; href: string; externo: boolean; badge: string }[] = [];
    for (const c of clipsQ.data?.clips || []) {
      if (items.length >= 4) break;
      items.push({
        id: "clip-" + c.id,
        titulo: c.titulo || "Clip VANTS",
        thumb: c.miniatura || null,
        href: "/clips/recientes",
        externo: false,
        badge: c.juego ? gameLabel(c.juego) : "Clip",
      });
    }
    for (const v of ytQ.data?.videos || []) {
      if (items.length >= 4) break;
      items.push({
        id: "yt-" + v.id,
        titulo: v.titulo,
        thumb: v.mini || (v.id ? `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg` : null),
        href: v.id ? `https://www.youtube.com/watch?v=${v.id}` : "/clips/recientes",
        externo: Boolean(v.id),
        badge: "YouTube",
      });
    }
    return items;
  }, [clipsQ.data?.clips, ytQ.data?.videos]);

  return (
    <div className="v5-soc-page">
      <div className="wrap pn-wrap pt-6 pb-2">
        <ComunidadNav actual="/comunidad" />
        <div className="pn-cfg-head mt-5 mb-2">
          <div>
            <h1 className="pn-cfg-title">COMUNIDAD VANTS</h1>
            <p className="pn-cfg-sub">Directos, clips, torneos abiertos y marketplace oficial de la comunidad competitiva.</p>
          </div>
          <div className="pn-nav-bar" role="tablist" aria-label="Secciones de Comunidad">
            <button
              type="button"
              role="tab"
              className={"pn-nav-pill cursor-pointer border-0 bg-transparent inline-flex items-center gap-1.5" + (tab === "envivo" ? " on" : "")}
              aria-selected={tab === "envivo"}
              onClick={() => setTab("envivo")}
              data-testid="comunidad-tab-envivo"
            >
              <span>En vivo</span>
              {liveCount > 0 && <span className="v5-soc-live-pill num">{liveCount}</span>}
            </button>
            <button
              type="button"
              role="tab"
              className={"pn-nav-pill cursor-pointer border-0 bg-transparent" + (tab === "clips" ? " on" : "")}
              aria-selected={tab === "clips"}
              onClick={() => setTab("clips")}
              data-testid="comunidad-tab-clips"
            >
              Mis clips
            </button>
            <button
              type="button"
              role="tab"
              className={"pn-nav-pill cursor-pointer border-0 bg-transparent" + (tab === "torneos" ? " on" : "")}
              aria-selected={tab === "torneos"}
              onClick={() => setTab("torneos")}
              data-testid="comunidad-tab-torneos"
            >
              Torneos
            </button>
            <button
              type="button"
              role="tab"
              className={"pn-nav-pill cursor-pointer border-0 bg-transparent" + (tab === "tienda" ? " on" : "")}
              aria-selected={tab === "tienda"}
              onClick={() => setTab("tienda")}
              data-testid="comunidad-tab-tienda"
            >
              Tienda
            </button>
          </div>
        </div>
      </div>

      {liveChannels.length > 0 && (
        <div className="wrap pt-6">
          <AlertaLiveRoja
            channels={liveChannels}
            context="comunidad"
            onWatchInVants={handleWatchInVants}
          />
        </div>
      )}

      {tab === "envivo" && (
        <div className="wrap py-8 grid gap-6" id="directos-comunidad" data-testid="social-envivo-hub">
          {watching && (
            <ReproductorEnVivo stream={watching} onClose={() => setWatching(null)} />
          )}

          {/* DIRECTOS EN VIVO */}
          <section className="grid gap-4">
            <div className="v5-soc-sec-head">
              <div>
                <div className="v5-soc-live-title">
                  <span className="dot-live" aria-hidden="true" />
                  <h2>
                    DIRECTOS EN <span style={{ color: "var(--rojo)" }}>VIVO</span>
                  </h2>
                </div>
                <p className="small muted mt-0.5">No te pierdas ningún stream de tus creadores favoritos.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link href="/perfil/ajustes" className="btn btn-sm btn-ghost">
                  Vincular canal
                </Link>
                <Link href="/en-vivo" className="v5-soc-outline-btn" data-testid="link-ver-todos-directos">
                  <span className="dot-live" aria-hidden="true" />
                  <span>Ver todos los directos</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>

            {loadingLive ? (
              <Skel h={180} n={2} />
            ) : canalesVitrina.length === 0 ? (
              <Empty
                code="directos · 0"
                title="Aún no hay canales registrados"
                text="Vincula tu canal de Twitch o Kick desde tu perfil para aparecer aquí."
                action={<Link href="/perfil/ajustes" className="link-arrow">Conectar mi canal →</Link>}
              />
            ) : (
              <div className="v5-soc-stream-grid" data-testid="social-stream-cards">
                {canalesVitrina.map((ch) => {
                  const isKick = ch.plataforma === "kick";
                  const brandLogo = pub(isKick ? "brand/logo-kick.svg" : "brand/logo-twitch.svg");
                  const cardInner = (
                    <>
                      <div className="v5-soc-thumb">
                        {ch.enVivo && ch.miniatura ? (
                          <img src={ch.miniatura} alt="" loading="lazy" className="live" />
                        ) : (
                          <>
                            <img
                              src={pub("img/patrocinadores-arena.jpg")}
                              alt=""
                              loading="lazy"
                              className="offline-arena"
                            />
                            <div
                              className={"v5-soc-thumb-vants " + (isKick ? "kick" : "twitch")}
                              aria-hidden="true"
                            >
                              <img
                                src={pub("brand/vants-emblema-v.png")}
                                alt=""
                                className="v5-soc-vants-mark"
                                loading="lazy"
                              />
                            </div>
                          </>
                        )}
                        <div className="v5-soc-thumb-grad" aria-hidden="true" />
                        {ch.enVivo ? (
                          <>
                            <span className="v5-soc-badge-live">
                              <span className="dot-live" aria-hidden="true" /> EN VIVO
                            </span>
                            {ch.espectadores != null && (
                              <span className="v5-soc-badge-viewers num">
                                {ch.espectadores.toLocaleString("es-VE")}
                              </span>
                            )}
                          </>
                        ) : (
                          <>
                            <span className="v5-soc-badge-plat" style={{ color: isKick ? "#53fc18" : "#c084fc" }}>
                              <img src={brandLogo} alt="" width={12} height={12} />
                              {isKick ? "KICK" : "TWITCH"}
                            </span>
                            <span className="v5-soc-badge-viewers">Ver canal ↗</span>
                          </>
                        )}
                      </div>
                      <div className="v5-soc-card-foot">
                        <span className="v5-soc-ch-av">
                          <img src={brandLogo} alt="" width={18} height={18} />
                        </span>
                        <div className="min-w-0 grow">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-sm truncate text-white">{ch.nombre}</span>
                            <SocialVerified />
                          </div>
                          <div className="text-xs muted truncate">
                            {ch.enVivo
                              ? ch.juego
                                ? `Jugando ${ch.juego}`
                                : "En directo ahora"
                              : `Canal oficial · ${isKick ? "Kick" : "Twitch"}`}
                          </div>
                        </div>
                      </div>
                    </>
                  );

                  return ch.enVivo ? (
                    <button
                      key={ch.key}
                      type="button"
                      onClick={() => setWatching(ch)}
                      className="v5-soc-stream-card live text-left"
                      data-testid={"social-stream-" + ch.plataforma + "-" + ch.canal}
                    >
                      {cardInner}
                    </button>
                  ) : (
                    <a
                      key={ch.key}
                      href={ch.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="v5-soc-stream-card"
                      data-testid={"social-stream-" + ch.plataforma + "-" + ch.canal}
                    >
                      {cardInner}
                    </a>
                  );
                })}
              </div>
            )}
          </section>

          {/* 2 COLUMNAS: COMUNIDAD ACTIVA + ÚLTIMOS CLIPS */}
          <div className="v5-soc-bento">
            <div className="v5-soc-bento-card" data-testid="social-comunidad-activa">
              <div className="flex items-start gap-3">
                <span className="v5-soc-bento-ico" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M20 2H4a2 2 0 00-2 2v18l4-4h14a2 2 0 002-2V4a2 2 0 00-2-2z" />
                  </svg>
                </span>
                <div>
                  <h3 className="v5-soc-bento-title">COMUNIDAD ACTIVA</h3>
                  <p className="text-xs muted">Únete a la conversación con los jugadores de VANTS.</p>
                </div>
              </div>

              <div className="v5-soc-members-row">
                <div className="v5-soc-avatars">
                  {avatarLista.map((j) => {
                    const av = j.avatar ? assetUrl(j.avatar) || j.avatar : null;
                    return (
                      <Link key={j.pid} href={"/u/" + j.pid} className="v5-soc-av-ring" title={j.nick}>
                        {av ? (
                          <img src={av} alt={j.nick} loading="lazy" referrerPolicy="no-referrer" />
                        ) : (
                          <img src={pub("brand/vants-emblema-v.png")} alt={j.nick} style={{ width: 26, height: 26, objectFit: "contain" }} loading="lazy" />
                        )}
                      </Link>
                    );
                  })}
                  {extraMiembros > 0 && (
                    <Link href="/sala" className="v5-soc-av-more num" title="Ver todos los miembros">
                      +{extraMiembros}
                    </Link>
                  )}
                </div>

                <a
                  href={DISCORD_VANTS}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="v5-soc-outline-btn"
                  data-testid="btn-unirse-chat"
                >
                  <span>Unirse al chat</span>
                  <span aria-hidden="true">→</span>
                </a>
              </div>
            </div>

            <div className="v5-soc-bento-card" data-testid="social-ultimos-clips">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="v5-soc-bento-ico" aria-hidden="true">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </span>
                  <div>
                    <h3 className="v5-soc-bento-title">ÚLTIMOS CLIPS</h3>
                    <p className="text-xs muted">Los mejores momentos de la comunidad.</p>
                  </div>
                </div>
                <Link href="/clips/recientes" className="v5-soc-outline-btn shrink-0" data-testid="btn-ver-mas-clips">
                  <span>Ver más clips</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>

              {ultimosClips.length === 0 ? (
                <div className="text-xs muted pt-2">
                  Todavía no hay clips públicos. Graba tus jugadas con <Link href="/clipper" className="underline text-white">VANTS PC</Link>.
                </div>
              ) : (
                <div className="v5-soc-clips-grid">
                  {ultimosClips.map((c) => {
                    const inner = (
                      <>
                        {c.thumb ? (
                          <img src={c.thumb} alt={c.titulo} loading="lazy" />
                        ) : (
                          <div className="v5-soc-clip-fallback">{c.badge}</div>
                        )}
                        <span className="v5-soc-clip-play" aria-hidden="true">▶</span>
                        <span className="v5-soc-clip-badge">{c.badge}</span>
                      </>
                    );
                    return c.externo ? (
                      <a key={c.id} href={c.href} target="_blank" rel="noopener noreferrer" className="v5-soc-clip-tile" title={c.titulo}>
                        {inner}
                      </a>
                    ) : (
                      <Link key={c.id} href={c.href} className="v5-soc-clip-tile" title={c.titulo}>
                        {inner}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* BANNER DISCORD */}
          <div className="v5-soc-discord" data-testid="social-discord-banner">
            <div className="flex items-center gap-4 min-w-0">
              <span className="v5-soc-discord-ico" aria-hidden="true">
                <img src={pub("brand/logo-discord-blanco.png")} alt="" width={34} height={34} />
              </span>
              <div className="min-w-0">
                <h3 className="v5-soc-discord-title">ÚNETE A NUESTRO DISCORD</h3>
                <p className="small muted">Participa, comparte y recibe novedades en tiempo real.</p>
              </div>
            </div>
            <a
              href={DISCORD_VANTS}
              target="_blank"
              rel="noopener noreferrer"
              className="v5-soc-discord-btn"
              data-testid="btn-entrar-discord"
            >
              <span>Entrar al Discord</span>
              <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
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
    </div>
  );
}
