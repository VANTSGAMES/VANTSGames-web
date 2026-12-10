/**
 * Vista «Estadísticas» del perfil (/track/mis-estadisticas).
 *
 * Rediseño tipo tracker (referencia visual: TRACKX / Game Tracker):
 * cabecera con chip de estado y accesos, tira de cifras reales del jugador,
 * parrilla con todos los juegos del circuito (los integrados saltan a su
 * sección), historial de partidas CS2 en filas con barras por métrica
 * (K/D · ADR · HS) y una sección por juego con datos reales de
 * FACEIT (CS2), Riot (VALORANT) y Epic (Fortnite).
 * Los números salen de /int/yo y /int/epic/yo; nada inventado.
 */
import type { CSSProperties, ReactNode } from "react";
import { Link } from "wouter";
import { Section } from "@/components/ui-vants";
import { PanelFaceit, useYo, type Partida } from "./PerfilFaceit";
import { PanelValorantPerfil } from "./Juegos";
import { PanelFortnite, useCuentaEpic } from "@/components/Fortnite";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/useApi";
import { JUEGOS } from "@/lib/juegos";
import { pub } from "@/lib/api";

const fmt = (v: number | null | undefined, suf = "") => (v == null ? "—" : String(v) + suf);
const fechaCorta = (s: string | null) => (s ? new Date(s).toLocaleDateString("es", { day: "2-digit", month: "short" }) : "");

/** Estado de estadísticas por juego: los integrados son enlaces a su sección. */
const ESTADO_JUEGO: Record<string, { l: string; clase: string; ancla: string }> = {
  valorant: { l: "Estadísticas integradas", clase: "tag tag-rojo", ancla: "#juego-valorant" },
  cs2: { l: "Estadísticas integradas", clase: "tag tag-rojo", ancla: "#juego-cs2" },
  fortnite: { l: "Estadísticas Epic", clase: "tag tag-ok", ancla: "#juego-fortnite" },
};
/** Los juegos con estadísticas van primero, como en el tracker de referencia. */
const ORDEN_JUEGOS: Record<string, number> = { valorant: 0, cs2: 1, fortnite: 2 };

/* ---------- Parrilla de juegos ---------- */
function ParrillaJuegos() {
  const juegos = [...JUEGOS].sort((a, b) => (ORDEN_JUEGOS[a.slug] ?? 9) - (ORDEN_JUEGOS[b.slug] ?? 9));
  return (
    <Section id="juegos-stats" eyebrow="Todos los juegos" title={<>Tus números, <span style={{ color: "var(--rojo)" }}>juego a juego</span></>} more={{ to: "/juegos", label: "Detalle por juego" }}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="stats-juegos">
        {juegos.map((j, i) => {
          const estado = ESTADO_JUEGO[j.slug];
          const estilo = { "--d": `${Math.min(i * 40, 280)}ms` } as CSSProperties;
          const contenido = (
            <>
              {j.img && <img src={pub(j.img)} alt={j.nombre} loading="lazy" />}
              <div>
                <div className="font-semibold leading-tight">{j.nombre}</div>
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <span className="tag">{j.plataforma}</span>
                  {estado ? <span className={estado.clase}>{estado.l}</span> : <span className="tag">Próximamente</span>}
                </div>
              </div>
            </>
          );
          return estado ? (
            <a key={j.slug} href={estado.ancla} className="juego3 a4-juego reveal" style={estilo} data-testid={"stats-juego-" + j.slug}>{contenido}</a>
          ) : (
            <div key={j.slug} className="juego3 a4-juego reveal" style={{ ...estilo, opacity: 0.62, filter: "grayscale(0.35)" }} data-testid={"stats-juego-" + j.slug}>{contenido}</div>
          );
        })}
      </div>
    </Section>
  );
}

/* ---------- Historial de partidas CS2 (FACEIT) ---------- */
function Barra({ l, v, max, suf = "" }: { l: string; v: number | null; max: number; suf?: string }) {
  const pct = v == null || v <= 0 ? 0 : Math.min(100, Math.round((v / max) * 100));
  return (
    <div className="grid gap-1 min-w-0">
      <div className="flex items-baseline justify-between gap-2 small">
        <span className="muted">{l}</span>
        <span className="num">{fmt(v, suf)}</span>
      </div>
      <div aria-hidden style={{ height: 4, borderRadius: 999, background: "rgba(255,255,255,0.08)" }}>
        <div style={{ height: 4, borderRadius: 999, width: pct + "%", background: "var(--rojo)", transition: "width 420ms var(--ease)" }} />
      </div>
    </div>
  );
}

/** Historial de partidas CS2 en filas tipo tracker: mapa y fecha, resultado, barras y enlace a FACEIT. */
function HistorialPartidas({ partidas }: { partidas: Partida[] }) {
  if (!partidas.length) return <div className="panel panel-pad small muted">Aún no hay partidas de CS2 registradas en FACEIT.</div>;
  return (
    <div className="panel overflow-hidden" data-testid="faceit-partidas">
      {partidas.map((p, i) => (
        <div key={p.id || i} className="row grid-cols-2 md:grid-cols-[minmax(110px,150px)_minmax(130px,1fr)_minmax(220px,2fr)_auto]">
          <div className="grid gap-1 min-w-0">
            <span className="font-semibold truncate">{(p.mapa || "Mapa").replace(/^de_/, "")}</span>
            <span className="small muted num">{fechaCorta(p.fecha)}</span>
          </div>
          <div className="grid gap-1">
            <span className="font-bold text-lg leading-tight" style={{ fontFamily: "var(--f-display)", textTransform: "uppercase", letterSpacing: "0.04em", color: p.victoria ? "var(--ok)" : "#ff5468" }}>
              {p.victoria ? "Victoria" : "Derrota"}
            </span>
            <span className="num small muted">{p.marcador || "—"}</span>
          </div>
          <div className="col-span-2 md:col-span-1 grid grid-cols-3 gap-3 items-end">
            <Barra l="K/D" v={p.kd} max={2} />
            <Barra l="ADR" v={p.adr} max={150} />
            <Barra l="HS" v={p.hs} max={100} suf=" %" />
          </div>
          <div className="hidden md:flex justify-end">
            {p.url && <a href={p.url} target="_blank" rel="noopener noreferrer" className="link-arrow">FACEIT <span aria-hidden>→</span></a>}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Vista completa de Estadísticas (/track/mis-estadisticas). */
export function EstadisticasCircuito() {
  const yo = useYo();
  const epic = useCuentaEpic();
  const riot = useApi<{ valorant?: { tier?: string | null; region?: string | null } | null }>("/int/riot", { auth: true });
  const faceit = yo.data?.faceit ?? null;
  const valo = riot.data?.valorant ?? null;
  const faceitVinculado = yo.data?.faceit_vinculado ?? false;
  const valoVinculado = Boolean(valo?.tier);
  const epicVinculado = Boolean(epic.data?.vinculada);
  const vinculado = faceitVinculado || valoVinculado || epicVinculado;
  const e = faceit?.estadisticas ?? null;
  const fn = epic.data?.stats ?? null;
  const cifras: [ReactNode, string][] = faceitVinculado
    ? [
        [<>{fmt(e?.partidas)}</>, "Partidas de CS2 · FACEIT"],
        [<>{fmt(e?.winrate, " %")}</>, "Victorias en CS2"],
        [<>{fmt(e?.kd)}</>, "K/D medio en CS2"],
        [<>{valo?.tier ? valo.tier : fmt(e?.racha)}</>, valo?.tier ? "Rango VALORANT" : "Racha actual"],
      ]
    : [
        [<>{valo?.tier || "—"}</>, valo?.region ? `VALORANT · ${valo.region.toUpperCase()}` : "Rango VALORANT"],
        [<>{fmt(fn?.victorias)}</>, "Victorias Fortnite"],
        [<>{fmt(e?.partidas)}</>, "Partidas CS2 · FACEIT"],
        [<>{fmt(e?.kd)}</>, "K/D medio CS2"],
      ];
  return (
    <div>
      {/* Cabecera estilo tracker */}
      <header className="wrap grid gap-5 pt-2" data-testid="stats-hero">
        <div className="flex flex-wrap gap-2 reveal anim-1">
          <span className="chip-vivo"><span className="estado-punto" data-ok={vinculado} aria-hidden /> {vinculado ? "Tus cuentas alimentan el circuito" : "Vincula tus cuentas para activar tus números"}</span>
        </div>
        <p className="lead reveal anim-2">Rendimiento real de tus cuentas: partidas, victorias, K/D y rachas de CS2 en FACEIT, tu progreso de VALORANT y tus números de Fortnite.</p>
        <div className="flex flex-wrap gap-3 reveal anim-3">
          <Link href="/perfil/cuentas" className="btn btn-rojo" data-testid="stats-vincular">Vincular cuentas</Link>
          <Link href="/torneos" className="btn">Competir en torneos</Link>
        </div>
      </header>

      {/* Tira de cifras reales del jugador (misma pieza de la portada) */}
      <div className="wrap mt-8">
        <div className="a4-cifras" data-testid="stats-cifras">
          {cifras.map(([v, l], i) => (
            <div key={i} className="a4-cifra"><div className="a4-cifra-n">{v}</div><div className="small muted">{l}</div></div>
          ))}
        </div>
        {!vinculado && !yo.isLoading && !riot.isLoading && (
          <p className="small muted mt-3">Sin cuentas vinculadas mostramos guiones. Conecta FACEIT, Discord/VantsTracker y Epic en <Link href="/perfil/cuentas" className="link-arrow">Cuentas vinculadas</Link> y tus estadísticas aparecen aquí.</p>
        )}
      </div>

      <ParrillaJuegos />

      {/* CS2 · FACEIT */}
      <Section id="juego-cs2" eyebrow="Counter-Strike 2 · FACEIT" title={<>CS2 con <span style={{ color: "var(--rojo)" }}>FACEIT</span></>} more={{ to: "/rankeds", label: "Ranking del circuito" }}>
        <div className="grid gap-4">
          <PanelFaceit />
          {e && e.recientes.length > 0 && (
            <div className="flex flex-wrap gap-1.5 items-center" data-testid="stats-recientes">
              <span className="small muted mr-2">Últimos resultados</span>
              {e.recientes.map((w, i) => <span key={i} className={"tag " + (w ? "tag-ok" : "tag-rojo")}>{w ? "V" : "D"}</span>)}
            </div>
          )}
          {faceit && <HistorialPartidas partidas={faceit.partidas} />}
        </div>
      </Section>

      {/* VALORANT · Riot */}
      <Section id="juego-valorant" eyebrow="VALORANT · Riot Games" title={<>Progreso de <span style={{ color: "var(--rojo)" }}>VALORANT</span></>}>
        <div className="grid gap-4">
          <PanelValorantPerfil />
          <p className="small muted">Conecta tu Riot ID para activar rango, RR y estadísticas: <Link href="/perfil/cuentas" className="link-arrow">Cuentas vinculadas →</Link></p>
        </div>
      </Section>

      {/* Fortnite · Epic */}
      <Section id="juego-fortnite" eyebrow="Fortnite · Epic Games" title="Fortnite">
        {epic.isLoading ? <div className="panel panel-pad"><div className="sk" style={{ height: 120 }} /></div> : <PanelFortnite c={epic.data} propio />}
      </Section>

      {/* Llamada final */}
      <section className="wrap py-12">
        <div className="a4-final" data-testid="stats-final">
          <div className="relative grid gap-6 md:grid-cols-[1.4fr_1fr] items-center">
            <div>
              <div className="eyebrow">Sigue midiendo</div>
              <h2 className="d-2 mt-3">Cada partida cuenta en el <span className="texto-degradado">circuito</span></h2>
              <p className="lead mt-3">Vincula FACEIT, Riot y Epic para que tus estadísticas alimenten tu perfil, el ranking y los torneos de VANTS.</p>
            </div>
            <div className="grid gap-3">
              <Link href="/perfil/cuentas" className="btn btn-rojo w-full">Vincular cuentas</Link>
              <Link href="/rankeds" className="btn w-full">Ver ranking</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function EstadisticasCs2Juego() {
  const yo = useYo();
  const faceit = yo.data?.faceit ?? null;
  const e = faceit?.estadisticas ?? null;
  const cifras: [ReactNode, string][] = [
    [<>{fmt(e?.partidas)}</>, "Partidas de CS2 · FACEIT"],
    [<>{fmt(e?.winrate, " %")}</>, "Victorias en CS2"],
    [<>{fmt(e?.kd)}</>, "K/D medio en CS2"],
    [<>{fmt(e?.racha)}</>, "Racha actual"],
  ];
  return (
    <Section id="mis-estadisticas" eyebrow="Counter-Strike 2 · FACEIT" title={<>CS2 con <span style={{ color: "var(--rojo)" }}>FACEIT</span></>} more={{ to: "/track/mis-estadisticas", label: "Ver todas mis estadísticas" }}>
      <div className="grid gap-4" data-testid="juego-stats-cs2">
        {yo.data?.faceit_vinculado && (
          <div className="a4-cifras">
            {cifras.map(([v, l], i) => (
              <div key={i} className="a4-cifra"><div className="a4-cifra-n">{v}</div><div className="small muted">{l}</div></div>
            ))}
          </div>
        )}
        <PanelFaceit />
        {e && e.recientes.length > 0 && (
          <div className="flex flex-wrap gap-1.5 items-center" data-testid="stats-recientes">
            <span className="small muted mr-2">Últimos resultados</span>
            {e.recientes.map((w, i) => <span key={i} className={"tag " + (w ? "tag-ok" : "tag-rojo")}>{w ? "V" : "D"}</span>)}
          </div>
        )}
        {faceit && <HistorialPartidas partidas={faceit.partidas} />}
      </div>
    </Section>
  );
}

/** Estadísticas reales del jugador para un juego concreto (/juegos/:slug y /track/:juego). */
export function MisEstadisticasJuego({ slug }: { slug: string }) {
  const { status } = useAuth();
  const autenticado = status === "autenticado";
  const j = JUEGOS.find((x) => x.slug === slug);
  const epic = useCuentaEpic(autenticado && slug === "fortnite");

  if (!j) return null;

  if (!autenticado) {
    return (
      <Section id="mis-estadisticas" eyebrow={`Tus números · ${j.label}`} title={<>Mis estadísticas de <span style={{ color: "var(--rojo)" }}>{j.label}</span></>}>
        <div className="panel panel-pad flex flex-wrap items-center justify-between gap-4" data-testid="juego-stats-guest">
          <div className="grid gap-1">
            <div className="font-semibold text-white">Conecta tu cuenta para ver tus estadísticas reales de {j.nombre}</div>
            <p className="small muted">Inicia sesión y vincula FACEIT, Riot/VantsTracker o Epic Games para seguir tu progreso en vivo.</p>
          </div>
          <Link href="/entrar" className="btn btn-rojo btn-sm">Iniciar sesión</Link>
        </div>
      </Section>
    );
  }

  if (slug === "valorant") {
    return (
      <Section id="mis-estadisticas" eyebrow="VALORANT · Riot Games" title={<>Progreso de <span style={{ color: "var(--rojo)" }}>VALORANT</span></>} more={{ to: "/track/mis-estadisticas", label: "Ver todas mis estadísticas" }}>
        <div className="grid gap-4" data-testid="juego-stats-valorant">
          <PanelValorantPerfil />
          <p className="small muted">Conecta tu Riot ID para activar rango, RR y estadísticas: <Link href="/perfil/cuentas" className="link-arrow">Cuentas vinculadas →</Link></p>
        </div>
      </Section>
    );
  }

  if (slug === "cs2") {
    return <EstadisticasCs2Juego />;
  }

  if (slug === "fortnite") {
    return (
      <Section id="mis-estadisticas" eyebrow="Fortnite · Epic Games" title="Fortnite" more={{ to: "/track/mis-estadisticas", label: "Ver todas mis estadísticas" }}>
        <div data-testid="juego-stats-fortnite">
          {epic.isLoading ? <div className="panel panel-pad"><div className="sk" style={{ height: 120 }} /></div> : <PanelFortnite c={epic.data} propio />}
        </div>
      </Section>
    );
  }

  return (
    <Section id="mis-estadisticas" eyebrow={`${j.nombre} · VANTS Track`} title={<>Tus estadísticas de <span style={{ color: "var(--rojo)" }}>{j.label}</span></>} more={{ to: "/track/mis-estadisticas", label: "Ver todas mis estadísticas" }}>
      <div className="panel panel-pad flex flex-wrap items-center justify-between gap-4" data-testid={"juego-stats-" + slug}>
        <div className="grid gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-white">Integración directa para {j.nombre}</span>
            <span className="tag">Próximamente</span>
          </div>
          <p className="small muted">Tus torneos y XP del circuito ya suman en tu rango VANTS. Puedes ver tus cuentas vinculadas de VALORANT, CS2 y Fortnite en Mis estadísticas.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/track/mis-estadisticas" className="btn btn-rojo btn-sm">Mis estadísticas</Link>
          <Link href="/perfil/cuentas" className="btn btn-sm">Vincular cuentas</Link>
        </div>
      </div>
    </Section>
  );
}
