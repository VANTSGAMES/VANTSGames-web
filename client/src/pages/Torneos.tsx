import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useLocation, useParams, useSearch } from "wouter";
import {
  CalendarClock,
  CheckCircle2,
  Gamepad2,
  GitBranch,
  Globe,
  MapPin,
  Swords,
  Trophy,
  Users,
  Wallet,
} from "lucide-react";
import { useApi } from "@/lib/useApi";
import { api, assetUrl, pub, type Paged, type Tournament, type Match } from "@/lib/api";
import { useAuth, AUTH_ENABLED } from "@/lib/auth";
import { PageHead, Section, Empty, Skel, ErrorBox, AuthGate, GameTag } from "@/components/ui-vants";
import { TournamentRow, TorneoCard, MatchRow } from "@/components/domain";
import { dinero, fecha, hora } from "@/lib/format";
import { useMisEquipos } from "./Vants";
import { TorneosHub } from "./TorneosHub";
import { LigasHub } from "./LigasHub";
import { AgendaHub } from "./AgendaHub";
import { MisEventos } from "./MisEventos";
import { JUEGO_POR_SLUG, filtrosJuegos } from "@/lib/juegos";
import { obtenerArtePorJuego, obtenerArteTorneo } from "@/lib/juegoArte";
import { JuegoShaderFondo } from "@/components/JuegoShaderFondo";
import { normalizeJuegoSlug, parseQueryParam } from "@/lib/urlFilters";
import {
  countTournamentsByGame,
  filterAndSortTournaments,
  normalizeText,
  type TorneoOrden,
} from "@/lib/discovery";
import { classifyBracketStatus, filterBracketMatches, type BracketStatusFilter } from "@/lib/competitive";
import { useMembresia } from "@/lib/useMembresia";
import { useQueryClient } from "@tanstack/react-query";

const JUEGOS = filtrosJuegos();
const POR_PAGINA = 12;

function GameFilter({
  value,
  onChange,
  counts,
  totalTodos,
}: {
  value: string;
  onChange: (v: string) => void;
  counts?: Record<string, number>;
  totalTodos?: number;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por juego" data-testid="torneos-filtro-juegos">
      {JUEGOS.map((j) => {
        const n = j.v ? (counts ? counts[j.v] : undefined) : totalTodos;
        return (
          <button
            key={j.v}
            type="button"
            className={"btn btn-sm " + (value === j.v ? "btn-rojo" : "btn-ghost")}
            aria-pressed={value === j.v}
            onClick={() => onChange(j.v)}
            data-testid={"filter-juego-" + (j.v || "todos")}
          >
            {j.l}
            {typeof n === "number" && n > 0 ? <span className="num opacity-80">({n})</span> : null}
          </button>
        );
      })}
    </div>
  );
}

function Pager({ pag, total, por, onPage }: { pag: number; total: number; por: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / por));
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3 border-t small" style={{ borderColor: "var(--linea-suave)" }}>
      <span className="muted num">Página {pag} de {pages} · {total} en total</span>
      <div className="flex gap-2">
        <button className="btn btn-sm" disabled={pag <= 1} onClick={() => onPage(pag - 1)}>Anterior</button>
        <button className="btn btn-sm" disabled={pag >= pages} onClick={() => onPage(pag + 1)}>Siguiente</button>
      </div>
    </div>
  );
}

const TABS_T = [{ v: "upcoming", l: "Próximos" }, { v: "ongoing", l: "En curso" }, { v: "archive", l: "Finalizados" }];
const REGIONES_BASE = ["LATAM", "Europa", "NA", "Global"] as const;

/** Cifras del circuito (v5): Inscripción abierta · En curso · Torneos totales. */
function ResumenTorneos({ proxN, cursoN, totalN, cargando }: { proxN: number; cursoN: number; totalN: number; cargando: boolean }) {
  const cards = [
    {
      v: proxN,
      l: "Inscripción abierta",
      c: "var(--rojo)",
      ico: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--rojo)" strokeWidth="2" aria-hidden="true">
          <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0zM17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ),
    },
    {
      v: cursoN,
      l: "En curso",
      c: "var(--aviso)",
      ico: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="var(--aviso)" aria-hidden="true">
          <path d="M8 5v14l11-7z" />
        </svg>
      ),
    },
    {
      v: totalN,
      l: "Torneos totales",
      c: "#ffffff",
      ico: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#e2e8f0" strokeWidth="2" aria-hidden="true">
          <path d="M4 21V4m0 0h13l-2 4.5L17 13H4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ),
    },
  ];
  return (
    <div className="v5-tkpi-grid" data-testid="torneos-resumen">
      {cards.map((item) => (
        <div key={item.l} className="v5-tkpi-card">
          <span className="v5-tkpi-ico">{item.ico}</span>
          <div>
            <div className="v5-tkpi-val num" style={{ color: item.c }}>{cargando ? "—" : item.v}</div>
            <div className="text-xs muted">{item.l}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Tarjeta ancha 16:9 estilo Figma «Todos os torneios - Jogo selecionado» (132:133). */
function FigmaTorneoCard({
  t,
  destacadoFecha = false,
  compact = false,
}: {
  t: Tournament;
  destacadoFecha?: boolean;
  compact?: boolean;
}) {
  const arte = obtenerArteTorneo(t, "card");
  const premioTxt = t.prize && t.prize.value > 0 ? dinero(t.prize.value, t.prize.currency) : null;
  const regionLabel = (t.region || "LATAM").trim();
  const modoMatch = (t.formato || "").toUpperCase().match(/\b([1-5]V[1-5]|BO[135])\b/);
  const modoAgua = modoMatch ? modoMatch[1] : "5V5";
  const cardImgSrc =
    arte.tema.slug === "valorant"
      ? pub(modoAgua === "1V1" ? "img/figma-valorant-1v1.png" : "img/figma-valorant-5v5.png")
      : pub(arte.src);
  const vivo = t.estado === "ongoing" || t.estado === "live";
  const fechaLabel = vivo
    ? "EN VIVO AHORA"
    : t.starts_at
      ? `${fecha(t.starts_at)}${hora(t.starts_at) ? `, ${hora(t.starts_at)}` : ""}`
      : "FECHA POR ANUNCIAR";

  return (
    <Link
      href={"/torneos/" + t.slug}
      className={"tg-card" + (compact ? " compact" : "")}
      data-testid={"row-torneo-" + t.slug}
      data-juego-arte={arte.tema.slug}
    >
      <div className="tg-card-media">
        <img
          src={cardImgSrc}
          alt={arte.alt}
          loading="lazy"
          style={{ objectPosition: arte.tema.slug === "valorant" ? "center 25%" : arte.objectPosition }}
        />
        <div className="tg-card-scrim" aria-hidden="true" />
        <span className="tg-card-brand">VANTS GAMES</span>
        <span className="tg-card-watermark" aria-hidden="true">{modoAgua}</span>
        <span className="tg-card-game">{arte.tema.etiqueta}</span>
      </div>

      <div className="tg-card-info">
        <span className={"tg-card-date num" + (destacadoFecha || vivo ? " highlight" : "")}>
          {fechaLabel}
        </span>
        <h3 className="tg-card-title truncate">{t.nombre}</h3>
        <p className="tg-card-meta">
          {regionLabel} • {t.formato || modoAgua} • {premioTxt || (t.fee > 0 ? dinero(t.fee, t.prize?.currency || "USD") : "Gratis")}
          {t.max_teams ? ` • ${t.max_teams} equipos` : ""}
        </p>
      </div>
    </Link>
  );
}

export function TorneosLista({ competir = false, embedded = false }: { competir?: boolean; embedded?: boolean }) {
  const [location] = useLocation();
  const searchStr = useSearch();
  const readJuegoFromUrl = () => normalizeJuegoSlug(parseQueryParam("juego", searchStr || window.location.search, window.location.hash));
  const [estado, setEstado] = useState(competir ? "upcoming" : "upcoming");
  const [juego, setJuego] = useState<string>(readJuegoFromUrl);
  const [region, setRegion] = useState<string>("");
  const [busqueda, setBusqueda] = useState("");
  const [orden, setOrden] = useState<TorneoOrden>("fecha");
  const [pag, setPag] = useState(1);

  const proxQ = useApi<{ data: Paged<Tournament> }>("/api/tournaments?estado=upcoming&pag=1&porPagina=100");
  const cursoQ = useApi<{ data: Paged<Tournament> }>("/api/tournaments?estado=ongoing&pag=1&porPagina=100");
  const archQ = useApi<{ data: Paged<Tournament> }>("/api/tournaments?estado=archive&pag=1&porPagina=100");
  const proxN = (proxQ.data?.data?.items || []).filter((t) => !t.is_demo).length;
  const cursoN = (cursoQ.data?.data?.items || []).filter((t) => !t.is_demo).length;
  const archN = (archQ.data?.data?.items || []).filter((t) => !t.is_demo).length;
  const tabCounts: Record<string, number> = { upcoming: proxN, ongoing: cursoN, archive: archN };

  useEffect(() => {
    const sync = () => {
      const fromUrl = readJuegoFromUrl();
      setJuego(fromUrl);
      setPag(1);
    };
    sync();
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, [location, searchStr]);

  const handleJuegoChange = (nextJuego: string) => {
    const clean = normalizeJuegoSlug(nextJuego);
    setJuego(clean);
    setPag(1);
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      if (clean) sp.set("juego", clean);
      else sp.delete("juego");
      const qs = sp.toString();
      const baseHash = window.location.hash.split("?")[0];
      const nextUrl = window.location.pathname + (qs ? "?" + qs : "") + baseHash;
      window.history.replaceState(null, "", nextUrl);
    }
  };

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && window.location.hash && window.location.search.includes("juego=")) {
        const sp = new URLSearchParams(window.location.search);
        sp.delete("juego");
        const qs = sp.toString();
        window.history.replaceState(null, "", window.location.pathname + (qs ? "?" + qs : "") + window.location.hash);
      }
    };
  }, []);

  const q = useApi<{ data: Paged<Tournament> }>(`/api/tournaments?estado=${estado}&pag=1&porPagina=100`);
  const todosItems = q.data?.data?.items || [];

  const conteosPorJuego = useMemo(() => countTournamentsByGame(todosItems), [todosItems]);

  const regionesDisponibles = useMemo(() => {
    const set = new Set<string>(REGIONES_BASE);
    for (const t of todosItems) if (t.region) set.add(t.region.trim());
    return Array.from(set);
  }, [todosItems]);

  const itemsVisibles = useMemo(() => {
    const base = filterAndSortTournaments(todosItems, { juego, query: busqueda, sort: orden });
    if (!region) return base;
    const target = region.toLowerCase();
    return base.filter((t) => (t.region || "LATAM").trim().toLowerCase() === target);
  }, [todosItems, juego, busqueda, orden, region]);

  const paginados = useMemo(
    () => itemsVisibles.slice((pag - 1) * POR_PAGINA, pag * POR_PAGINA),
    [itemsVisibles, pag],
  );

  const juegoActivo = juego ? JUEGO_POR_SLUG[juego] || null : null;
  const arteCta = obtenerArtePorJuego(juego || null, "banner");
  const archItemsVisibles = useMemo(() => {
    const raw = (archQ.data?.data?.items || []).filter((t) => !t.is_demo);
    return filterAndSortTournaments(raw, { juego, query: busqueda, sort: "fecha" }).slice(0, 6);
  }, [archQ.data, juego, busqueda]);

  const tituloSeccion =
    estado === "ongoing"
      ? "TORNEOS EN CURSO"
      : estado === "archive"
        ? "TORNEOS ANTERIORES"
        : "PRÓXIMOS TORNEOS";

  return (
    <>
      {!embedded ? (
        <TorneosHub juegoFiltro={juego || undefined} />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <div className="v5-rk-eyebrow">Circuito VANTS</div>
            <h2 className="v5-mem-title">EXPLORAR <span style={{ color: "var(--rojo)" }}>TORNEOS</span></h2>
          </div>
          <Link href={juego ? "/torneos/crear?juego=" + encodeURIComponent(juego) : "/torneos/crear"} className="btn btn-rojo btn-sm" data-testid="cta-crear-torneo">
            Crear mi torneo →
          </Link>
        </div>
      )}
      <div className={(embedded ? "" : "wrap tg-wrap ") + "grid gap-5 pb-14"}>
        <div className={!embedded ? "tg-section" : ""}>
          {!embedded && (
            <>
              <span className="tg-ghost-word" aria-hidden="true">
                {estado === "archive" ? "ANTERIORES" : "TORNEOS"}
              </span>
              <div className="tg-section-head">
                <h2 className="tg-section-h2">{tituloSeccion}</h2>
                {juego ? (
                  <button
                    type="button"
                    onClick={() => handleJuegoChange("")}
                    className="tg-ver-todos"
                    data-testid="button-ver-todos-juegos-top"
                  >
                    VER TODOS LOS JUEGOS <span aria-hidden>→</span>
                  </button>
                ) : (
                  <Link href="/torneos/crear" className="tg-ver-todos">
                    CREAR TORNEO <span aria-hidden>→</span>
                  </Link>
                )}
              </div>
            </>
          )}

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 mb-4">
            {!competir ? (
              <div className="flex flex-wrap gap-1.5" role="tablist">
                {TABS_T.map((t) => (
                  <button
                    key={t.v}
                    type="button"
                    role="tab"
                    className={"v5-mem-pill" + (estado === t.v ? " activo" : "")}
                    aria-selected={estado === t.v}
                    onClick={() => { setEstado(t.v); setPag(1); }}
                    data-testid={"tab-" + t.v}
                  >
                    {t.l} {tabCounts[t.v] > 0 ? `(${tabCounts[t.v]})` : ""}
                  </button>
                ))}
              </div>
            ) : <span />}
            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
              <input
                type="search"
                className="input h-10 w-full sm:w-56"
                placeholder={juegoActivo ? `Buscar en ${juegoActivo.label}…` : "Buscar torneo, región…"}
                aria-label="Buscar torneo"
                value={busqueda}
                onChange={(e) => { setBusqueda(e.target.value); setPag(1); }}
                data-testid="input-buscar-torneo"
              />
              <select
                className="input h-10 w-full sm:w-44"
                aria-label="Filtrar torneos por región"
                value={region}
                onChange={(e) => { setRegion(e.target.value); setPag(1); }}
                data-testid="select-region-torneo"
              >
                <option value="">Región: Todas</option>
                {regionesDisponibles.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <select
                className="input h-10 w-full sm:w-48"
                aria-label="Filtrar torneos por juego"
                value={juego}
                onChange={(e) => handleJuegoChange(e.target.value)}
                data-testid="select-juego-torneo"
              >
                {JUEGOS.map((j) => {
                  const n = j.v ? conteosPorJuego[j.v] : todosItems.length;
                  return (
                    <option key={j.v || "todos"} value={j.v}>
                      {j.v ? `${j.l}${n ? ` (${n})` : ""}` : `Juegos: Todos${todosItems.length ? ` (${todosItems.length})` : ""}`}
                    </option>
                  );
                })}
              </select>
              <select
                className="input h-10 w-full sm:w-48"
                aria-label="Ordenar torneos"
                value={orden}
                onChange={(e) => { setOrden(e.target.value as TorneoOrden); setPag(1); }}
                data-testid="select-orden-torneo"
              >
                <option value="fecha">Ordenar: Próximos</option>
                <option value="premio">Ordenar: Mayor premio</option>
                <option value="plazas">Ordenar: Más plazas</option>
              </select>
            </div>
          </div>

          <div className="relative z-10 mb-5">
            <ResumenTorneos proxN={proxN} cursoN={cursoN} totalN={proxN + cursoN + archN} cargando={proxQ.isLoading || cursoQ.isLoading} />
          </div>

          <div className={"relative z-10 " + (itemsVisibles.length && !q.isLoading && !q.error ? "" : "panel")} data-testid="panel-lista-torneos">
            {q.isLoading ? (
              <Skel />
            ) : q.error ? (
              <ErrorBox error={q.error} what="los torneos" onRetry={() => q.refetch()} />
            ) : itemsVisibles.length === 0 ? (
              <Empty
                code={"torneos · " + estado + (juegoActivo ? " · " + juegoActivo.slug : "")}
                title={
                  busqueda
                    ? "Ningún torneo coincide con tu búsqueda"
                    : juegoActivo
                      ? `No hay torneos de ${juegoActivo.nombre} en esta categoría`
                      : competir
                        ? "No hay inscripciones abiertas"
                        : "No hay torneos en esta categoría"
                }
                text={
                  busqueda
                    ? "Prueba con otro término o limpia el filtro de juego."
                    : juegoActivo
                      ? `Cuando la organización o la comunidad publiquen un torneo de ${juegoActivo.nombre}, aparecerá exclusivamente aquí.`
                      : "Los torneos los publica la organización desde el panel interno. Vuelve más tarde o sigue los anuncios en Comunidad."
                }
                action={
                  busqueda ? (
                    <button type="button" className="btn btn-sm" onClick={() => setBusqueda("")}>
                      Limpiar búsqueda
                    </button>
                  ) : juegoActivo ? (
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="btn btn-sm" onClick={() => handleJuegoChange("")} data-testid="button-ver-todos-juegos">
                        Ver todos los juegos
                      </button>
                      <Link
                        href={"/torneos/crear?juego=" + encodeURIComponent(juegoActivo.slug)}
                        className="btn btn-sm btn-rojo"
                      >
                        Crear torneo de {juegoActivo.label}
                      </Link>
                    </div>
                  ) : (
                    <Link href="/comunidad" className="link-arrow">
                      Ver comunidad <span aria-hidden>→</span>
                    </Link>
                  )
                }
              />
            ) : embedded ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{paginados.map((t) => <TorneoCard key={t.slug} t={t} />)}</div>
                <Pager pag={pag} total={itemsVisibles.length} por={POR_PAGINA} onPage={setPag} />
              </>
            ) : (
              <>
                <div className={estado === "archive" ? "tg-grid-3" : "tg-grid-2"}>
                  {paginados.map((t, idx) => (
                    <FigmaTorneoCard
                      key={t.slug}
                      t={t}
                      destacadoFecha={estado !== "archive" && pag === 1 && idx === 0}
                      compact={estado === "archive"}
                    />
                  ))}
                </div>
                <Pager pag={pag} total={itemsVisibles.length} por={POR_PAGINA} onPage={setPag} />
              </>
            )}
          </div>
        </div>

        {/* Sección TORNEOS ANTERIORES (grid 3 cols · Figma 155:67) cuando estamos viendo próximos/en curso */}
        {!embedded && estado !== "archive" && archItemsVisibles.length > 0 && (
          <section className="tg-section" data-testid="torneos-anteriores">
            <span className="tg-ghost-word" aria-hidden="true">ANTERIORES</span>
            <div className="tg-section-head">
              <h2 className="tg-section-h2">TORNEOS ANTERIORES</h2>
              <button
                type="button"
                onClick={() => { setEstado("archive"); setPag(1); }}
                className="tg-ver-todos"
              >
                VER HISTORIAL COMPLETO <span aria-hidden>→</span>
              </button>
            </div>
            <div className="tg-grid-3">
              {archItemsVisibles.map((t) => (
                <FigmaTorneoCard key={"arch-" + t.slug} t={t} compact />
              ))}
            </div>
          </section>
        )}

        <div className="v5-pat-final mt-4" data-testid="torneos-organizar-cta" data-juego-arte={arteCta.tema.slug}>
          <img
            src={pub(arteCta.src)}
            alt=""
            className="v5-pat-final-bg"
            style={{ objectPosition: arteCta.objectPosition }}
            aria-hidden="true"
          />
          <div className="v5-pat-final-scrim" aria-hidden="true" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className="v5-pat-idea-ico" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--rojo)" strokeWidth="2">
                  <path d="M3 17L5 7l5 5 2-6 2 6 5-5 2 10H3zm1 2h16v2H4v-2z" strokeLinejoin="round" />
                </svg>
              </span>
              <div>
                <h3 className="v5-pat-final-title">¿QUIERES ORGANIZAR UN <span style={{ color: "var(--rojo)" }}>TORNEO?</span></h3>
                <p className="small muted">Crea tu propio torneo en VANTS y llega a toda la comunidad competitiva.</p>
              </div>
            </div>
            <Link href={juego ? "/torneos/crear?juego=" + encodeURIComponent(juego) : "/torneos/crear"} className="v5-soc-discord-btn">
              <span>Crear torneo ahora</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}

/* ---------------- Bracket ---------------- */
interface Llave { ronda: string; slot: number; team_a: string | null; team_b: string | null; score_a: number | null; score_b: number | null; estado: string | null; ganador: string | null }

const BRACKET_STATUS_FILTERS: { v: BracketStatusFilter; l: string }[] = [
  { v: "todos", l: "Todos" },
  { v: "live", l: "En vivo" },
  { v: "finished", l: "Finalizados" },
  { v: "pending", l: "Pendientes" },
];

export function Bracket({ torneo }: { torneo: string }) {
  const q = useApi<{ equipos: any[]; bracket: Llave[] }>("/api/torneos/bracket?torneo=" + encodeURIComponent(torneo));
  const [teamQuery, setTeamQuery] = useState("");
  const [roundFilter, setRoundFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<BracketStatusFilter>("todos");
  const [compact, setCompact] = useState(false);

  const allMatches = q.data?.bracket || [];
  const roundNames = useMemo(() => {
    const seen = new Set<string>();
    for (const l of allMatches) seen.add(String(l.ronda));
    return Array.from(seen);
  }, [allMatches]);

  const rondas = useMemo(() => {
    const filtered = filterBracketMatches(allMatches, {
      round: roundFilter,
      status: statusFilter,
      teamQuery,
    });
    const m = new Map<string, Llave[]>();
    for (const l of filtered) {
      const k = String(l.ronda);
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(l);
    }
    m.forEach((v) => v.sort((a, b) => (a.slot || 0) - (b.slot || 0)));
    return Array.from(m.entries());
  }, [allMatches, roundFilter, statusFilter, teamQuery]);

  if (q.isLoading) return <Skel h={80} n={2} />;
  if (q.error && q.error.code !== "sin_datos") return <ErrorBox error={q.error} what="el bracket" onRetry={() => q.refetch()} />;
  if (allMatches.length === 0)
    return <Empty code="bracket · sin sembrar" title="El bracket aún no se ha generado" text="Se genera en el servidor cuando cierran las inscripciones y se confirman los equipos." />;

  const normalizedQuery = normalizeText(teamQuery);
  const hasFilters = Boolean(normalizedQuery || roundFilter || statusFilter !== "todos");

  return (
    <div className="grid gap-4" data-testid="bracket-container">
      <div className="panel panel-pad grid gap-3" style={{ background: "var(--grafito-1)" }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <input
            type="search"
            className="input h-10 w-full sm:w-64"
            placeholder="Buscar o resaltar equipo…"
            aria-label="Buscar equipo en el bracket"
            value={teamQuery}
            onChange={(e) => setTeamQuery(e.target.value)}
            data-testid="input-buscar-bracket"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            {BRACKET_STATUS_FILTERS.map((st) => (
              <button
                key={st.v}
                type="button"
                className={"btn btn-sm " + (statusFilter === st.v ? "btn-rojo" : "btn-ghost")}
                aria-pressed={statusFilter === st.v}
                onClick={() => setStatusFilter(st.v)}
                data-testid={"filter-bracket-status-" + st.v}
              >
                {st.l}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              aria-pressed={compact}
              onClick={() => setCompact((c) => !c)}
              data-testid="button-bracket-compact"
            >
              {compact ? "Vista normal" : "Vista compacta"}
            </button>
          </div>
        </div>
        {roundNames.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por ronda">
            <button
              type="button"
              className={"btn btn-sm " + (!roundFilter ? "btn-rojo" : "btn-ghost")}
              aria-pressed={!roundFilter}
              onClick={() => setRoundFilter("")}
              data-testid="filter-bracket-round-all"
            >
              Todas las rondas
            </button>
            {roundNames.map((r) => (
              <button
                key={r}
                type="button"
                className={"btn btn-sm " + (roundFilter === r ? "btn-rojo" : "btn-ghost")}
                aria-pressed={roundFilter === r}
                onClick={() => setRoundFilter(r)}
                data-testid={"filter-bracket-round-" + r}
              >
                {r}
              </button>
            ))}
          </div>
        )}
      </div>

      {rondas.length === 0 ? (
        <Empty
          code="bracket · filtro"
          title="Ninguna llave coincide con los filtros"
          text="Ajusta la ronda, el estado o el nombre del equipo buscado."
          action={
            hasFilters ? (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setTeamQuery("");
                  setRoundFilter("");
                  setStatusFilter("todos");
                }}
              >
                Limpiar filtros
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-x-auto pb-2" data-testid="bracket">
          <div className="flex gap-5 min-w-max">
            {rondas.map(([ronda, llaves]) => (
              <div key={ronda} className={"grid content-around " + (compact ? "gap-2.5" : "gap-4")} style={{ width: compact ? 205 : 236 }}>
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow">{ronda}</span>
                  <span className="text-[11px] muted num">{llaves.length}</span>
                </div>
                {llaves.map((l) => {
                  const st = classifyBracketStatus(l);
                  const highlighted =
                    Boolean(normalizedQuery) &&
                    normalizeText([l.team_a, l.team_b].filter(Boolean).join(" ")).includes(normalizedQuery);
                  return (
                    <div
                      key={ronda + l.slot}
                      className="panel"
                      style={{
                        borderLeft: st === "live" ? "2px solid var(--rojo)" : undefined,
                        boxShadow: highlighted ? "inset 0 0 0 1px var(--rojo)" : undefined,
                      }}
                    >
                      {[{ n: l.team_a, s: l.score_a }, { n: l.team_b, s: l.score_b }].map((t, i) => {
                        const win = l.ganador && t.n && l.ganador === t.n;
                        return (
                          <div
                            key={i}
                            className={"flex justify-between gap-2 " + (compact ? "px-2.5 py-1.5 text-sm" : "px-3 py-2")}
                            style={{
                              borderTop: i ? "1px solid var(--linea-suave)" : undefined,
                              color: win ? "var(--blanco)" : t.n ? "var(--gris-1)" : "var(--gris-3)",
                              fontWeight: win ? 700 : 500,
                            }}
                          >
                            <span className="truncate">{t.n || "Por definir"}</span>
                            <span className="num">{t.s ?? "–"}</span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Inscripción ---------------- */
function Inscripcion({ t }: { t: Tournament }) {
  const { status, login } = useAuth();
  const mem = useMembresia();
  const [form, setForm] = useState({ equipo: "", tag: "", capitan: "", region: t.region || "" });
  const [st, setSt] = useState<{ k: "idle" | "enviando" | "ok" | "error"; msg?: string }>({ k: "idle" });
  const qc = useQueryClient();
  const mis = useMisEquipos();
  const delJuego = (mis.data?.equipos || []).filter((e) => e.juego === t.game?.slug);
  const usarEquipo = (slug: string) => {
    const e = delJuego.find((x) => x.slug === slug);
    if (!e) return;
    const cap = e.miembros.find((m) => m.rol === "capitan");
    setForm({ equipo: e.nombre, tag: e.tag || "", capitan: cap ? cap.nick : form.capitan, region: e.region || form.region });
  };
  if (t.estado !== "upcoming") return <p className="muted small">Las inscripciones de este torneo están cerradas.</p>;
  if (status !== "autenticado") {
    return (
      <div className="grid gap-3">
        <p className="muted small">Para inscribir un equipo necesitas iniciar sesión. El capitán queda asociado a tu cuenta.</p>
        {AUTH_ENABLED && status === "anonimo" && <button className="btn btn-rojo" onClick={() => login({ returnTo: "/torneos/" + t.slug })} data-testid="button-inscribir-login">Iniciar sesión para inscribirte</button>}
      </div>
    );
  }
  if (st.k === "ok") {
    return (
      <div className="grid gap-4" data-testid="inscripcion-ok">
        <div className="empty" style={{ borderColor: "rgba(61,220,132,.4)" }} role="status">
          <div className="check-circulo d-2" style={{ color: "var(--ok)" }} aria-hidden="true">✓</div>
          <span className="empty-code" style={{ color: "var(--ok)" }}>inscripción · pendiente</span>
          <p className="d-3">Solicitud registrada</p>
          <p className="small muted">La organización revisará la inscripción de <strong>{form.equipo}</strong>{form.tag ? <span className="num"> [{form.tag}]</span> : null} en <strong>{t.nombre}</strong>.</p>
          <p className="small muted">Recibirás un correo de confirmación y el estado aparecerá en <Link href="/comunidad?tab=torneos" className="link-arrow">Comunidad · Torneos</Link>.</p>
        </div>
        {mem.sinPlan && <UpsellPlan motivo="inscripcion" />}
      </div>
    );
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (form.equipo.trim().length < 3) { setSt({ k: "error", msg: "El nombre del equipo debe tener al menos 3 caracteres." }); return; }
    if (!/^[A-Za-z0-9]{2,4}$/.test(form.tag)) { setSt({ k: "error", msg: "El tag debe tener entre 2 y 4 caracteres alfanuméricos." }); return; }
    if (!form.capitan.trim()) { setSt({ k: "error", msg: "Indica el nick del capitán." }); return; }
    setSt({ k: "enviando" });
    try {
      await api("/api/torneos/inscribir", { method: "POST", auth: true, body: { torneo: t.slug, juego: t.game?.slug, ...form } });
      setSt({ k: "ok" });
      qc.invalidateQueries({ queryKey: ["/int/mis-inscripciones"] });
      // Correo de confirmación al capitán (lo omite el worker si no hay email o API key).
      api("/int/email/inscripcion", { method: "POST", auth: true, body: { torneo: t.slug } }).catch(() => null);
    } catch (err: any) {
      const m: Record<string, string> = { equipo_ya_inscrito: "Ese equipo ya está inscrito en este torneo.", datos_invalidos: "Revisa los datos del equipo.", sin_sesion: "Tu sesión expiró.", "Origen no permitido": "Este dominio aún no está autorizado por la API para inscribir equipos." };
      setSt({ k: "error", msg: m[err.code] || "No se pudo registrar la inscripción (" + err.code + ")." });
    }
  };
  const set = (k: keyof typeof form) => (e: any) => setForm({ ...form, [k]: e.target.value });
  return (
    <form onSubmit={submit} className="grid gap-4" data-testid="form-inscripcion">
      <div className="flex flex-wrap gap-2">
        <span className="tag">{t.game?.nombre || ""}</span>
        {t.formato ? <span className="tag">{t.formato}</span> : null}
        {t.prize ? <span className="tag tag-rojo">{dinero(t.prize.value, t.prize.currency)}</span> : null}
      </div>
      {delJuego.length > 0 ? (
        <div className="field"><label htmlFor="mi-eq">Inscribir uno de mis equipos</label><select id="mi-eq" className="input" defaultValue="" onChange={(e) => usarEquipo(e.target.value)} data-testid="select-mi-equipo"><option value="" disabled>Elegir equipo…</option>{delJuego.map((e) => <option key={e.slug} value={e.slug}>{e.nombre}{e.tag ? " [" + e.tag + "]" : ""}</option>)}</select></div>
      ) : mis.data ? <p className="small muted">¿Aún no tienes equipo de {t.game?.nombre || "este juego"}? <Link href="/mi-equipo" className="link-arrow">Crea uno</Link> y vuelve aquí.</p> : null}
      <div className="field"><label htmlFor="eq">Nombre del equipo</label><input id="eq" className="input" required maxLength={32} value={form.equipo} onChange={set("equipo")} placeholder="Ej.: Reyes del Aim" /></div>
      <div className="grid grid-cols-2 gap-3">
        <div className="field"><label htmlFor="tg">Tag (2–4)</label><input id="tg" className="input" required maxLength={4} pattern="[A-Za-z0-9]{2,4}" value={form.tag} onChange={set("tag")} placeholder="VNTS" /></div>
        <div className="field"><label htmlFor="rg">Región</label><input id="rg" className="input" maxLength={40} value={form.region} onChange={set("region")} placeholder="LATAM" /></div>
      </div>
      <div className="field"><label htmlFor="cp">Capitán (nick en el juego)</label><input id="cp" className="input" required maxLength={40} value={form.capitan} onChange={set("capitan")} placeholder="Tu nick dentro del juego" /></div>
      <button className="btn btn-rojo" disabled={st.k === "enviando"} data-testid="button-inscribir">{st.k === "enviando" ? "Enviando…" : "Solicitar inscripción"}</button>
      {st.k === "error" && <p className="small" role="alert" style={{ color: "#ff5468" }}>{st.msg}</p>}
      <p className="small muted">La organización confirma cada plaza. Te avisaremos por correo y en la campana de notificaciones.</p>
    </form>
  );
}

/** Upsell a planes para jugadores sin plan (tras inscribirse, en Ranked…). */
export function UpsellPlan({ motivo }: { motivo: "inscripcion" | "ranked" | "clips" }) {
  const textos = {
    inscripcion: { t: "Inscríbete sin fee con VANTS PRO", d: "Los planes VANTS quitan el fee de inscripción en torneos abiertos y te dan cola prioritaria en VANTS Ranked." },
    ranked: { t: "Cola prioritaria con VANTS PRO", d: "Con un plan activo entras primero en las colas de VANTS Ranked y acumulas rango más rápido." },
    clips: { t: "Canal verificado con VANTS CREATOR", d: "Los creadores con plan tienen canal de clips verificado, destacado en la sala y kit de overlays." },
  }[motivo];
  return (
    <div className="panel panel-pad flotar" style={{ borderColor: "rgba(255,13,46,.4)" }} data-testid={"upsell-" + motivo}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="eyebrow mb-2">Ventaja de planes</div>
          <div className="d-3">{textos.t}</div>
          <p className="small muted mt-2" style={{ maxWidth: "44ch" }}>{textos.d}</p>
        </div>
        <span className="candado" style={{ fontSize: "1.6rem" }} aria-hidden="true">🔒</span>
      </div>
      <Link href="/membresias" className="btn btn-rojo btn-sm mt-3" data-testid={"upsell-btn-" + motivo}>Ver planes VANTS</Link>
    </div>
  );
}

const MAP_POOLS: Record<string, { nombre: string; bombs: string; nota: string; img?: string }[]> = {
  valorant: [
    { nombre: "Bind", bombs: "2 Bombs", nota: "Teletransportadores directos sin zona central.", img: "img/mapas/valorant-bind.jpg" },
    { nombre: "Haven", bombs: "3 Bombs", nota: "Tres sitios de spike y rotaciones tácticas rápidas.", img: "img/mapas/valorant-haven.jpg" },
    { nombre: "Split", bombs: "2 Bombs", nota: "Control vertical por medio y cuerdas elevadas.", img: "img/mapas/valorant-split.jpg" },
    { nombre: "Ascent", bombs: "2 Bombs", nota: "Puertas blindadas y disputas clave en el medio.", img: "img/mapas/valorant-ascent.jpg" },
    { nombre: "Lotus", bombs: "3 Bombs", nota: "Puertas giratorias y tres puntos de control.", img: "img/mapas/valorant-haven.jpg" },
    { nombre: "Sunset", bombs: "2 Bombs", nota: "Duelos agresivos en el carril central.", img: "img/mapas/valorant-ascent.jpg" },
    { nombre: "Abyss", bombs: "2 Bombs", nota: "Mapa sin bordes con saltos de alto riesgo.", img: "img/mapas/valorant-split.jpg" },
  ],
  cs2: [
    { nombre: "Mirage", bombs: "2 Bombs", nota: "Clásico táctico con dominio vital del medio.", img: "img/mapas/cs2-mirage.jpg" },
    { nombre: "Inferno", bombs: "2 Bombs", nota: "Control estrecho en Banana y ejecuciones rápidas.", img: "img/mapas/cs2-inferno.jpg" },
    { nombre: "Dust II", bombs: "2 Bombs", nota: "Duelos largos de precisión y rotaciones directas.", img: "img/mapas/cs2-dust2.jpg" },
    { nombre: "Ancient", bombs: "2 Bombs", nota: "Combates cerrados y utilidades en templo.", img: "img/mapas/cs2-ancient.jpg" },
    { nombre: "Anubis", bombs: "2 Bombs", nota: "Múltiples accesos por canales hacia ambos sitios.", img: "img/mapas/cs2-mirage.jpg" },
    { nombre: "Nuke", bombs: "2 Bombs", nota: "Dos niveles verticales y control de exterior.", img: "img/mapas/cs2-inferno.jpg" },
    { nombre: "Train", bombs: "2 Bombs", nota: "Ángulos largos entre vagones y retakes tácticos.", img: "img/mapas/cs2-dust2.jpg" },
  ],
};

function regionesDeTorneo(region?: string | null): { code: string; label: string }[] {
  const raw = (region || "LATAM").trim();
  const norm = raw.toUpperCase();
  if (norm === "LATAM" || norm.includes("LATAM") || norm.includes("SUR")) {
    return [
      { code: "VE", label: "Venezuela" },
      { code: "CO", label: "Colombia" },
      { code: "MX", label: "México" },
      { code: "BR", label: "Brasil" },
    ];
  }
  return [
    { code: norm.slice(0, 2) || "GL", label: raw },
    { code: "LA", label: "LATAM" },
  ];
}

export function TorneoDetalle() {
  const { slug } = useParams<{ slug: string }>();
  const q = useApi<{ data: Tournament }>("/api/tournaments/" + slug);
  const brQ = useApi<{ equipos: any[]; bracket: Llave[] }>(
    slug ? "/api/torneos/bracket?torneo=" + encodeURIComponent(slug) : null,
  );
  const [tab, setTab] = useState("resumen");
  const [verTodosMapas, setVerTodosMapas] = useState(false);

  if (q.isLoading) return <div className="wrap py-16"><Skel n={4} /></div>;
  if (q.error) {
    return (
      <div className="wrap py-16">
        {q.error.status === 404 ? (
          <Empty
            code="404 · torneo"
            title="Este torneo no existe o fue retirado"
            action={<Link href="/torneos" className="link-arrow">Volver a torneos →</Link>}
          />
        ) : (
          <ErrorBox error={q.error} what="el torneo" onRetry={() => q.refetch()} />
        )}
      </div>
    );
  }

  const t = q.data!.data;
  const premio = t.prize && t.prize.value > 0 ? dinero(t.prize.value, t.prize.currency) : null;
  const arteBanner = obtenerArteTorneo(t, "banner");
  const arteCard = obtenerArteTorneo(t, "card");
  const todosEquipos = brQ.data?.equipos || [];
  const equiposConfirmados = todosEquipos.filter((e) => e.status !== "pendiente" && e.status !== "rechazado");
  const gameSlug = arteBanner.tema.slug;
  const mapas = MAP_POOLS[gameSlug] || [];
  const mapasVisibles = verTodosMapas ? mapas : mapas.slice(0, 4);
  const regiones = regionesDeTorneo(t.region);
  const plazasRestantes = t.max_teams ? Math.max(0, t.max_teams - equiposConfirmados.length) : null;

  const irAInscripcion = () => {
    setTab("resumen");
    setTimeout(() => {
      document.getElementById("td-inscripcion")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
  };

  const formatoCards = [
    {
      k: "Juego",
      v: t.game?.nombre || arteBanner.tema.nombre,
      Icon: Gamepad2,
    },
    {
      k: "Período de check-in",
      v: t.starts_at ? "45 min antes de comenzar" : "Horario por anunciar",
      Icon: CalendarClock,
    },
    {
      k: "Tamaño de equipo",
      v: t.formato || "5v5 + suplentes",
      Icon: Users,
    },
    {
      k: "Cuota de entrada",
      v: t.fee > 0 ? dinero(t.fee, t.prize?.currency || "USD") : "Entrada gratuita",
      Icon: Wallet,
    },
    {
      k: "Premio",
      v: premio || "Puntos de ranking y XP",
      Icon: Trophy,
    },
    {
      k: "Formato",
      v: t.formato || "Eliminación simple",
      Icon: GitBranch,
    },
  ];

  return (
    <div className="td-page">
      {/* 1. HERO FULL-BLEED DEL TORNEO (Figma 157:109 / Mobile 238:852) */}
      <header className="td-hero" data-juego-arte={arteBanner.tema.slug}>
        <JuegoShaderFondo juego={arteBanner.tema.slug} opacity={0.48} />
        <img
          src={pub(arteBanner.src)}
          alt=""
          aria-hidden="true"
          className="td-hero-bg"
          style={{ objectPosition: arteBanner.objectPosition }}
        />
        <div className="td-hero-scrim" aria-hidden="true" />
        <div className="td-hero-beams" aria-hidden="true" />

        <div className="wrap td-hero-inner">
          <Link href="/torneos" className="td-back-link">← Volver a torneos</Link>

          <div className="td-hero-main">
            <div className="td-hero-copy">
              <div className="td-org-row">
                <span className="td-org-logo">
                  {t.logo_url ? (
                    <img src={assetUrl(t.logo_url)!} alt="" width={36} height={36} />
                  ) : (
                    <img src={pub("img/mascota.webp")} alt="VANTS GAMES" width={36} height={36} />
                  )}
                </span>
                <span className="td-org-label">Organizado por <strong>VANTS GAMES</strong></span>
                <CheckCircle2 size={16} className="text-[#ff0d2e] shrink-0" aria-hidden />
                <div className="flex flex-wrap gap-1.5">
                  <GameTag g={t.game} />
                  {t.major && <span className="tag tag-rojo">Major</span>}
                  {t.is_demo && <span className="tag tag-aviso">Demo</span>}
                </div>
              </div>

              <h1 className="td-hero-h1">{t.nombre}</h1>

              <p className="td-hero-summary">
                {(t.region || "LATAM").trim()} • {t.formato || "Eliminación simple"} •{" "}
                {premio || (t.fee > 0 ? dinero(t.fee, t.prize?.currency || "USD") : "Entrada gratuita")}
                {t.max_teams ? ` • ${t.max_teams} cupos` : ""}
                {t.starts_at ? ` • ${fecha(t.starts_at, { day: "2-digit", month: "short" })} ${hora(t.starts_at)}` : ""}
              </p>

              <div className="td-hero-actions">
                <button
                  type="button"
                  onClick={irAInscripcion}
                  className="th-cta"
                  data-testid="cta-participar-torneo"
                >
                  <Swords size={16} aria-hidden />
                  {t.estado === "upcoming" ? "Participar en el torneo" : "Ver estado e inscripción"}
                </button>
                <button
                  type="button"
                  onClick={() => setTab("bracket")}
                  className="th-cta-secondary"
                >
                  Ver bracket
                </button>
              </div>
            </div>

            <div className="td-hero-art-card hidden lg:block">
              <img
                src={pub(arteCard.src)}
                alt={arteCard.alt}
                style={{ objectPosition: arteCard.objectPosition }}
              />
            </div>
          </div>
        </div>
      </header>

      {/* 2. PESTAÑAS (Resumen · Bracket · Partidos) */}
      <div className="wrap td-tabs-wrap">
        <div className="tabs" role="tablist">
          {[["resumen", "Resumen"], ["bracket", "Bracket"], ["partidos", "Partidos"]].map(([v, l]) => (
            <button
              key={v}
              role="tab"
              className="tab"
              aria-selected={tab === v}
              onClick={() => setTab(v)}
              data-testid={"tab-torneo-" + v}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {/* 3. RESUMEN (Figma 157:108 Desktop 2 cols / 238:851 Mobile) */}
      {tab === "resumen" && (
        <div className="wrap td-content-grid">
          <div className="td-col-main">
            {/* FORMATO (6 tarjetas 3×2 en desktop, carrusel horizontal en móvil) */}
            <section className="td-sec" aria-labelledby="td-h-formato">
              <h2 id="td-h-formato" className="td-sec-h2">Formato</h2>
              <div className="td-format-grid">
                {formatoCards.map(({ k, v, Icon }) => (
                  <article key={k} className="td-format-card">
                    <span className="td-format-ico" aria-hidden="true">
                      <Icon size={20} />
                    </span>
                    <div className="td-format-label">{k}</div>
                    <div className="td-format-val">{v}</div>
                  </article>
                ))}
              </div>
            </section>

            {/* REGIONES (barra horizontal de regiones) */}
            <section className="td-sec" aria-labelledby="td-h-regiones">
              <h2 id="td-h-regiones" className="td-sec-h2">Regiones</h2>
              <div className="td-regions-row">
                {regiones.map((r) => (
                  <div key={r.label} className="td-region-chip">
                    <span className="td-region-badge" aria-hidden="true">
                      <Globe size={16} />
                    </span>
                    <strong>{r.label}</strong>
                  </div>
                ))}
                <Link href="/torneos" className="td-region-chip td-region-more">
                  <strong>VER TODOS</strong>
                </Link>
              </div>
            </section>

            {/* INFORMACIÓN (Reglas + Premiación + Equipos confirmados) */}
            <section className="td-sec" aria-labelledby="td-h-info">
              <h2 id="td-h-info" className="td-sec-h2">Información</h2>
              <div className="td-info-box">
                <div className="td-info-block">
                  <h3>Reglas · {t.game?.nombre || "Circuito VANTS"}</h3>
                  <p>
                    {t.descripcion ||
                      "Torneo oficial del circuito VANTS GAMES. Todos los capitanes deben completar el check-in antes del inicio y jugar con el roster registrado en la plataforma. Los resultados y llaves se validan en el servidor."}
                  </p>
                </div>

                <div className="td-info-block">
                  <h3>Premiación · {t.game?.nombre || "Circuito VANTS"}</h3>
                  <p>
                    {premio
                      ? `Bolsa oficial de ${premio} distribuida entre los finalistas del circuito. Cuota de entrada: ${t.fee > 0 ? dinero(t.fee, t.prize?.currency || "USD") : "Gratis"}.`
                      : `Entrada ${t.fee > 0 ? dinero(t.fee, t.prize?.currency || "USD") : "gratuita"} · Suma puntos oficiales para el ranking de temporada y XP VANTS.`}
                  </p>
                </div>

                <div className="td-info-block">
                  <h3>Equipos confirmados</h3>
                  <Participantes slug={t.slug} />
                </div>
              </div>
            </section>
          </div>

          {/* COLUMNA DERECHA (Equipos · Inscripción · Mapas) */}
          <aside className="td-col-side">
            {/* Tarjeta EQUIPOS (Figma 160:306) */}
            <section className="td-sec" aria-labelledby="td-h-equipos">
              <h2 id="td-h-equipos" className="td-sec-h2">Equipos</h2>
              <div className="td-teams-card">
                <div className="td-teams-confirmed">
                  <small>Confirmados</small>
                  <strong className="num">
                    {equiposConfirmados.length}{" "}
                    {equiposConfirmados.length === 1 ? "equipo" : "equipos"}
                  </strong>
                </div>
                <div className="td-teams-row">
                  <span>Inscritos</span>
                  <strong className="num">{todosEquipos.length} equipos</strong>
                </div>
                <div className="td-teams-row">
                  <span>Cupos</span>
                  <strong className="num">
                    {plazasRestantes !== null
                      ? `${plazasRestantes} disponibles`
                      : t.max_teams
                        ? `${t.max_teams} cupos`
                        : "Abierto"}
                  </strong>
                </div>
                <div className="td-teams-row td-teams-avatars-row">
                  <span>Equipos inscritos</span>
                  <div className="td-avatar-stack" aria-label="Equipos registrados">
                    {equiposConfirmados.slice(0, 3).map((eq) => (
                      <span key={eq.id} className="td-avatar-dot" title={eq.name}>
                        {(eq.tag || eq.name || "VN").slice(0, 2).toUpperCase()}
                      </span>
                    ))}
                    <span className="td-avatar-dot td-avatar-plus">
                      {equiposConfirmados.length > 3 ? `+${equiposConfirmados.length - 3}` : "+"}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Panel INSCRIBIR EQUIPO */}
            <section id="td-inscripcion" className="td-sec" aria-labelledby="td-h-inscribir">
              <h2 id="td-h-inscribir" className="td-sec-h2">Inscribir equipo</h2>
              <div className="td-inscripcion-card">
                <Inscripcion t={t} />
              </div>
            </section>

            {/* MAPAS (Figma 161:110 — solo juegos con pool táctico de mapas) */}
            {mapas.length > 0 && (
              <section className="td-sec" aria-labelledby="td-h-mapas">
                <h2 id="td-h-mapas" className="td-sec-h2">Mapas</h2>
                <div className="td-veto-bar">
                  <span className="inline-flex items-center gap-2">
                    <MapPin size={15} className="text-[#ff0d2e]" aria-hidden />
                    Veto de mapas
                  </span>
                  <strong className="td-veto-on">Activo</strong>
                </div>

                <div className="td-maps-list">
                  {mapasVisibles.map((m) => (
                    <article key={m.nombre} className="td-map-card">
                      <img
                        src={pub(m.img || arteCard.src)}
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        className="td-map-bg"
                        style={{ objectPosition: m.img ? "center center" : arteCard.objectPosition }}
                      />
                      <div className="td-map-scrim" aria-hidden="true" />
                      <span className="td-map-watermark" aria-hidden="true">
                        {arteBanner.tema.etiqueta}
                      </span>
                      <div className="td-map-body">
                        <small>{m.bombs}</small>
                        <strong>{m.nombre}</strong>
                        <p>{m.nota}</p>
                      </div>
                      <span className="td-map-side-bar" aria-hidden="true" />
                    </article>
                  ))}
                </div>

                {mapas.length > 4 && (
                  <button
                    type="button"
                    onClick={() => setVerTodosMapas((v) => !v)}
                    className="td-maps-toggle"
                  >
                    {verTodosMapas ? "VER MENOS" : `VER TODOS (${mapas.length})`}
                  </button>
                )}
              </section>
            )}
          </aside>
        </div>
      )}
      {tab === "bracket" && <div className="wrap py-8"><Bracket torneo={t.slug} /></div>}
      {tab === "partidos" && <TorneoPartidos slug={t.slug} juego={t.game?.slug} />}
    </div>
  );
}

function Participantes({ slug }: { slug: string }) {
  const q = useApi<{ equipos: any[] }>("/api/torneos/bracket?torneo=" + encodeURIComponent(slug));
  const eq = (q.data?.equipos || []).filter((e) => e.status !== "pendiente");
  if (q.isLoading) return <Skel n={2} h={44} />;
  if (eq.length === 0) return <Empty code="equipos · 0" title="Ningún equipo confirmado todavía" />;
  return <div className="grid-auto grid sm:grid-cols-2">{eq.map((e) => <div key={e.id} className="p-3 flex gap-2 items-center"><span className="tag">{e.tag}</span><span className="font-semibold truncate">{e.name}</span></div>)}</div>;
}

function TorneoPartidos({ slug, juego }: { slug: string; juego?: string }) {
  const qs = ["live", "upcoming", "finished"].map((e) => useApi<{ data: Paged<Match> }>(`/api/matches?estado=${e}&porPagina=50${juego ? "&juego=" + juego : ""}`));
  const all = qs.flatMap((q) => q.data?.data.items || []).filter((m) => m.tournament_slug === slug);
  return (
    <div className="wrap py-8"><div className="panel">
      {qs.some((q) => q.isLoading) ? <Skel /> : all.length === 0 ? <Empty code="partidos · 0" title="Sin partidos publicados para este torneo" /> : all.map((m, i) => <MatchRow key={i} m={m} />)}
    </div></div>
  );
}

/* ---------------- Agenda / resultados ---------------- */
export function Agenda({ modo }: { modo: "agenda" | "resultados" }) {
  const [estado, setEstado] = useState(modo === "agenda" ? "live" : "finished");
  const [juego, setJuego] = useState("");
  const [pag, setPag] = useState(1);
  const q = useApi<{ data: Paged<Match> }>(`/api/matches?estado=${estado}&pag=${pag}&porPagina=20${juego ? "&juego=" + juego : ""}`, { refetchMs: estado === "live" ? 30_000 : undefined });
  const d = q.data?.data;
  return (
    <>
      {modo === "agenda" ? <AgendaHub /> : <PageHead eyebrow="Resultados" title="Últimos resultados" lead="Resultados oficiales registrados por la organización." />}
      <div className="wrap">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          {modo === "agenda" ? (
            <div className="tabs" role="tablist">{[["live", "En vivo"], ["upcoming", "Próximos"]].map(([v, l]) => <button key={v} role="tab" className="tab" aria-selected={estado === v} onClick={() => { setEstado(v); setPag(1); }}>{l}</button>)}</div>
          ) : <span />}
          <GameFilter value={juego} onChange={(v) => { setJuego(v); setPag(1); }} />
        </div>
        <div className="panel">
          {q.isLoading ? <Skel /> : q.error ? <ErrorBox error={q.error} what="los partidos" onRetry={() => q.refetch()} /> : !d || d.items.length === 0 ? (
            <Empty code={"partidos · " + estado} title={estado === "live" ? "No hay partidos en directo" : estado === "upcoming" ? "No hay partidos programados" : "Todavía no hay resultados"} text="Los partidos se crean al generarse el bracket de cada torneo." />
          ) : (<>{d.items.map((m, i) => <MatchRow key={i} m={m} />)}<Pager pag={d.pag} total={d.total} por={d.porPagina || 20} onPage={setPag} /></>)}
        </div>
      </div>
    </>
  );
}

export function MiCalendario() {
  return (
    <>
      <AuthGate what="tus eventos">
        <MisEventos />
      </AuthGate>
    </>
  );
}

export function BracketPrincipal() {
  const q = useApi<{ data: Paged<Tournament> }>("/api/tournaments?estado=ongoing&porPagina=12");
  const t = (q.data?.data.items || []).find((x) => x.major) || q.data?.data.items[0];
  return (
    <>
      <PageHead eyebrow="Bracket principal" title={t ? t.nombre : "Bracket principal"} lead="El cuadro del torneo principal en curso. Los resultados los registra la organización." actions={t ? <Link href={"/torneos/" + t.slug} className="btn btn-sm">Ficha del torneo</Link> : undefined} />
      <div className="wrap">
        {q.isLoading ? <Skel /> : q.error ? <ErrorBox error={q.error} what="el torneo principal" onRetry={() => q.refetch()} /> : !t ? (
          <Empty code="bracket · sin torneo en curso" title="No hay un torneo en curso" text="El bracket principal aparece cuando hay un torneo en marcha." action={<Link href="/torneos" className="link-arrow">Ver próximos torneos →</Link>} />
        ) : <Bracket torneo={t.slug} />}
      </div>
    </>
  );
}

export function Ligas() {
  const [juego, setJuego] = useState("");
  const q = useApi<{ data: Paged<Tournament> }>("/api/tournaments?estado=archive&porPagina=100");
  const todos = q.data?.data?.items || [];
  const counts = useMemo(() => countTournamentsByGame(todos), [todos]);
  const visibles = useMemo(
    () => filterAndSortTournaments(todos, { juego }),
    [todos, juego],
  );
  return (
    <>
      <LigasHub />
      <Section title="Torneos de temporadas anteriores">
        <div className="grid gap-4">
          <GameFilter value={juego} onChange={setJuego} counts={counts} totalTodos={todos.length} />
          <div className="panel">
            {q.isLoading ? <Skel /> : q.error ? <ErrorBox error={q.error} what="el archivo" onRetry={() => q.refetch()} /> : visibles.length === 0 ? (
              <Empty
                code={"ligas · " + (juego || "0")}
                title={juego && JUEGO_POR_SLUG[juego] ? `Sin temporadas cerradas de ${JUEGO_POR_SLUG[juego].nombre}` : "Todavía no hay temporadas cerradas"}
                text="Al terminar la primera temporada su clasificación y torneos quedarán archivados aquí."
              />
            ) : visibles.map((t) => <TournamentRow key={t.slug} t={t} />)}
          </div>
        </div>
      </Section>
    </>
  );
}
