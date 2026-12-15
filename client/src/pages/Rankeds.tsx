import { useMemo, useState } from "react";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { useAuth } from "@/lib/auth";
import { assetUrl, pub, type Team } from "@/lib/api";
import { RANGOS, rangoDeXp, rangoTextoXp, type Rango } from "@/lib/rangos";
import { EmblemaRango, VisorRango3D } from "@/components/EmblemaRango";
import { PodioTarjetas } from "@/components/PodioRanked";
import { BanderaPais } from "@/components/BanderaPais";
import { DEFAULT_COUNTRY_CODE, normalizeCountryCode } from "@/lib/playerProfileMeta";
import { Empty, Skel, VANTS_LOGO_PNG } from "@/components/ui-vants";

/**
 * Rankeds VANTS:
 * 1) Hero RANGOS VANTS + vitrina del rango (emblema metálico + modo 3D opcional)
 * 2) ESCALA DE RANGOS de 9 niveles: Hierro → Bronce → Plata → Oro → Platino → Diamante → Maestro → Legend → Inmortal
 * 3) Tarjetas Progresión · Recompensas · Beneficios
 * 4) Arena TOP 100 JUGADORES (tabla competitiva + TOP 3 DEL CIRCUITO + ESTADÍSTICAS GENERALES) con datos reales.
 */

type FaceitRow = {
  pos: number;
  pid?: string | null;
  vants?: string | null;
  fundador?: boolean;
  nick: string;
  avatar: string | null;
  pais?: string | null;
  nivel?: number | null;
  elo?: number | null;
  partidas?: number | null;
  winrate?: number | null;
  kd?: number | null;
  equipo?: { nombre: string; slug?: string } | null;
};

type XpRow = {
  pos: number;
  pid?: string | null;
  nick: string;
  avatar: string | null;
  xp: number;
  fundador?: boolean;
  equipo?: { nombre: string; slug?: string } | null;
};

type UnifiedRow = {
  pos: number;
  pid: string | null;
  nick: string;
  avatar: string | null;
  pais: string;
  fundador: boolean;
  rango: Rango;
  puntos: number;
  partidas: number | null;
  winrate: number | null;
  equipo: string | null;
};

const PAGE_SIZE = 10;

function CrownMini({ color }: { color: string }) {
  return (
    <svg width="14" height="11" viewBox="0 0 24 18" fill="none" aria-hidden="true" className="shrink-0">
      <path d="M2 14L4 4L9 9L12 2L15 9L20 4L22 14H2Z" fill={color} />
    </svg>
  );
}

function VerifiedBadge() {
  return (
    <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-label="Fundador verificado" className="shrink-0">
      <circle cx="10" cy="10" r="8.5" fill="#7c3aed" />
      <path d="M6.5 10.2L8.9 12.6L13.8 7.6" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Rankeds() {
  const { status } = useAuth();
  const progresoQ = useApi<{ vants: { xp: number } }>("/int/progreso", { auth: true, enabled: status === "autenticado" });
  const rankingQ = useApi<{ faceit: FaceitRow[]; xp: XpRow[] }>("/int/ranking");
  const jugadoresQ = useApi<{ jugadores: { pid: string; nick: string; avatar: string | null; fundador?: boolean; xp?: number; elo?: number | null }[] }>("/int/jugadores");
  const teamsQ = useApi<{ data: Team[] }>("/api/teams");

  const miXp = progresoQ.data?.vants?.xp ?? 0;
  const miEstado = rangoDeXp(miXp);

  // Por defecto destacamos el rango del jugador (si tiene sesión) o Diamante en la vitrina.
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [modo3D, setModo3D] = useState(false);
  const [vista, setVista] = useState<"xp" | "faceit" | "equipos">("xp");
  const [busqueda, setBusqueda] = useState("");
  const [page, setPage] = useState(1);

  const selectedRank: Rango = useMemo(() => {
    if (selectedCode) return RANGOS.find((r) => r.code === selectedCode) || RANGOS[5];
    return status === "autenticado" ? miEstado.actual : RANGOS[5];
  }, [selectedCode, status, miEstado.actual]);

  const faceitByPid = useMemo(() => {
    const m = new Map<string, FaceitRow>();
    for (const r of rankingQ.data?.faceit || []) {
      if (r.pid) m.set(r.pid, r);
      m.set("nick:" + (r.vants || r.nick).trim().toLowerCase(), r);
    }
    return m;
  }, [rankingQ.data?.faceit]);

  const xpByPid = useMemo(() => {
    const m = new Map<string, XpRow>();
    for (const r of rankingQ.data?.xp || []) {
      if (r.pid) m.set(r.pid, r);
      m.set("nick:" + r.nick.trim().toLowerCase(), r);
    }
    return m;
  }, [rankingQ.data?.xp]);

  const filasTabla: UnifiedRow[] = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (vista === "faceit") {
      return (rankingQ.data?.faceit || [])
        .map((r, idx) => {
          const xpMatch = (r.pid && xpByPid.get(r.pid)) || xpByPid.get("nick:" + (r.vants || r.nick).trim().toLowerCase());
          return {
            pos: r.pos || idx + 1,
            pid: r.pid || null,
            nick: r.vants || r.nick,
            avatar: r.avatar,
            pais: normalizeCountryCode(r.pais) || DEFAULT_COUNTRY_CODE,
            fundador: Boolean(r.fundador || xpMatch?.fundador),
            rango: rangoDeXp(xpMatch?.xp ?? 0).actual,
            puntos: r.elo ?? 0,
            partidas: r.partidas ?? null,
            winrate: r.winrate ?? null,
            equipo: r.equipo?.nombre || null,
          };
        })
        .filter((r) => !q || r.nick.toLowerCase().includes(q) || (r.equipo || "").toLowerCase().includes(q));
    }

    return (rankingQ.data?.xp || [])
      .map((r, idx) => {
        const fc = (r.pid && faceitByPid.get(r.pid)) || faceitByPid.get("nick:" + r.nick.trim().toLowerCase());
        return {
          pos: r.pos || idx + 1,
          pid: r.pid || null,
          nick: r.nick,
          avatar: r.avatar || fc?.avatar || null,
          pais: normalizeCountryCode(fc?.pais) || DEFAULT_COUNTRY_CODE,
          fundador: Boolean(r.fundador || fc?.fundador),
          rango: rangoDeXp(r.xp).actual,
          puntos: r.xp,
          partidas: fc?.partidas ?? null,
          winrate: fc?.winrate ?? null,
          equipo: r.equipo?.nombre || fc?.equipo?.nombre || null,
        };
      })
      .filter((r) => !q || r.nick.toLowerCase().includes(q) || r.rango.nombre.toLowerCase().includes(q) || (r.equipo || "").toLowerCase().includes(q));
  }, [vista, rankingQ.data, faceitByPid, xpByPid, busqueda]);

  const equiposFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return (teamsQ.data?.data || []).filter((t) => !q || t.name.toLowerCase().includes(q) || (t.tag || "").toLowerCase().includes(q));
  }, [teamsQ.data?.data, busqueda]);

  const totalItems = vista === "equipos" ? equiposFiltrados.length : filasTabla.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * PAGE_SIZE;
  const pageRows = filasTabla.slice(startIdx, startIdx + PAGE_SIZE);
  const pageTeams = equiposFiltrados.slice(startIdx, startIdx + PAGE_SIZE);

  const podioFilas = useMemo(() => {
    if (vista === "faceit") return rankingQ.data?.faceit || [];
    return rankingQ.data?.xp || [];
  }, [vista, rankingQ.data]);

  const totalJugadores = Math.max(
    (jugadoresQ.data?.jugadores || []).length,
    (rankingQ.data?.xp || []).length,
    (rankingQ.data?.faceit || []).length,
  );
  const totalPartidas = (rankingQ.data?.faceit || []).reduce((acc, r) => acc + (r.partidas || 0), 0);
  const totalEquipos = (teamsQ.data?.data || []).length;

  const irAMiRango = () => {
    setSelectedCode(miEstado.actual.code);
    document.getElementById("escala-rangos")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div className="v5-rk-page">
      {/* 1. HERO RANGOS VANTS */}
      <section className="v5-rk-hero" style={{ "--c": selectedRank.color } as React.CSSProperties}>
        <div className="wrap v5-rk-hero-in">
          <div className="v5-rk-hero-copy">
            <div className="v5-rk-eyebrow">Sistema de rangos</div>
            <h1 className="v5-rk-title">
              RANGOS <span className="v5-rk-red">VANTS</span>
            </h1>
            <p className="v5-rk-lead">
              Demuestra tu habilidad, compite y asciende en el ranking con nuestro sistema de 9 rangos: de Hierro hasta Maestro, Legend e Inmortal.
            </p>

            {status === "autenticado" ? (
              <div className="v5-rk-mybar" data-testid="mi-rango">
                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" onClick={irAMiRango} className="v5-rk-cta">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                      <path d="M4 20V14M10 20V8M16 20V11M22 20V4" strokeLinecap="round" />
                    </svg>
                    <span>VER MI RANGO</span>
                    <span aria-hidden="true">›</span>
                  </button>
                  <div className="flex items-center gap-2 text-xs">
                    <EmblemaRango code={miEstado.actual.code} size={26} />
                    <span style={{ color: miEstado.actual.color, fontWeight: 700, textTransform: "uppercase" }}>
                      {miEstado.actual.nombre}
                    </span>
                    <span className="muted num">· {miXp.toLocaleString("es-VE")} XP</span>
                  </div>
                </div>
                <div className="v5-rk-progress-wrap">
                  <div className="barra-creditos">
                    <span style={{ width: `${Math.round(miEstado.progreso * 100)}%`, background: `linear-gradient(90deg, var(--rojo), ${miEstado.actual.color})` }} />
                  </div>
                  <div className="text-xs muted num">
                    {miEstado.siguiente
                      ? `Faltan ${miEstado.faltan.toLocaleString("es-VE")} XP para ${miEstado.siguiente.nombre}`
                      : "Has alcanzado el rango máximo de VANTS"}
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link href="/entrar" className="v5-rk-cta">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                    <path d="M4 20V14M10 20V8M16 20V11M22 20V4" strokeLinecap="round" />
                  </svg>
                  <span>VER MI RANGO</span>
                  <span aria-hidden="true">›</span>
                </Link>
                <a href="#top-jugadores" className="btn">Ver Top 100</a>
              </div>
            )}
          </div>

          <div className="v5-rk-stage" style={{ "--c": selectedRank.color } as React.CSSProperties}>
            <span className="v5-rk-corner tl" aria-hidden="true" />
            <span className="v5-rk-corner tr" aria-hidden="true" />
            <span className="v5-rk-corner bl" aria-hidden="true" />
            <span className="v5-rk-corner br" aria-hidden="true" />
            <div className="v5-rk-aura" aria-hidden="true" />
            {modo3D ? (
              <div className="v5-rk-emblema-hero">
                <VisorRango3D key={selectedRank.code} code={selectedRank.code} color={selectedRank.color} size={172} />
              </div>
            ) : (
              <div className="v5-rk-emblema-hero">
                <EmblemaRango code={selectedRank.code} size={172} />
              </div>
            )}
            <div className="v5-rk-stage-pill" style={{ borderColor: selectedRank.color }}>
              {selectedRank.nombre}
            </div>
            <div className="text-xs muted num mt-1">
              {rangoTextoXp(selectedRank)} · {selectedRank.lema}
            </div>
            <button
              type="button"
              className="text-[11px] uppercase tracking-wider muted hover:text-white underline mt-1"
              onClick={() => setModo3D((v) => !v)}
            >
              {modo3D ? "Ver emblema HD" : "Girar en 3D"}
            </button>
          </div>
        </div>
      </section>

      {/* 2. ESCALA DE RANGOS (9 TIERS) */}
      <section id="escala-rangos" className="wrap py-10 scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <div className="eyebrow mb-2">Todos los rangos</div>
            <h2 className="d-2">
              ESCALA DE <span style={{ color: "var(--rojo)" }}>RANGOS</span>
            </h2>
          </div>
          <div className="v5-rk-info-pill">
            <span className="v5-rk-i" aria-hidden="true">i</span>
            <span>Sube de rango jugando, gana XP y demuestra tu nivel.</span>
          </div>
        </div>

        <div className="v5-escalera" data-testid="rankeds-escalera">
          {RANGOS.map((r) => {
            const esMio = status === "autenticado" && miEstado.actual.code === r.code;
            const activo = selectedRank.code === r.code;
            return (
              <button
                key={r.code}
                type="button"
                className={"v5-rango-card" + (activo ? " activo" : "") + (esMio ? " mio" : "")}
                style={{ "--c": r.color } as React.CSSProperties}
                onClick={() => setSelectedCode(r.code)}
                aria-pressed={activo}
                data-testid={"rango-card-" + r.nombre.toLowerCase()}
              >
                {esMio && (
                  <span className="v5-tu-rango">
                    <CrownMini color="#ffffff" />
                    TU RANGO
                  </span>
                )}
                <EmblemaRango code={r.code} size={68} />
                <span className="v5-rango-nombre" style={{ color: activo || esMio ? "#fff" : r.color }}>
                  {r.nombre}
                </span>
                <span className="v5-rango-xp num">{rangoTextoXp(r)}</span>
              </button>
            );
          })}
        </div>

        {/* 3. PROGRESIÓN · RECOMPENSAS · BENEFICIOS */}
        <div className="v5-rk-perks">
          {[
            {
              titulo: "Progresión",
              texto: "Gana partidas, aumenta tu XP y avanza en la escala de rangos.",
              color: "#a855f7",
              to: "#top-jugadores",
              icon: (
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <path d="M4 20V14M10 20V9M16 20V12M22 20V4" strokeLinecap="round" />
                </svg>
              ),
            },
            {
              titulo: "Recompensas",
              texto: "Desbloquea insignias y recompensas exclusivas al alcanzar nuevos rangos.",
              color: "#f5c044",
              to: "/clasificacion",
              icon: (
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0zM17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ),
            },
            {
              titulo: "Beneficios",
              texto: "Accede a torneos, eventos y contenido destacado según tu rango.",
              color: "#8b5cf6",
              to: "/torneos",
              icon: (
                <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 21 12 17.77 5.82 21 7 14.14l-5-4.87 6.91-1.01L12 2z" />
                </svg>
              ),
            },
          ].map((item) => {
            const content = (
              <>
                <span className="v5-perk-ico" style={{ color: item.color }}>{item.icon}</span>
                <div className="min-w-0 grow">
                  <div className="v5-perk-title">{item.titulo}</div>
                  <p className="text-xs muted mt-0.5">{item.texto}</p>
                </div>
                <span className="v5-perk-arrow" aria-hidden="true">→</span>
              </>
            );
            return item.to.startsWith("#") ? (
              <a key={item.titulo} href={item.to} className="v5-perk-card" style={{ "--c": item.color } as React.CSSProperties}>
                {content}
              </a>
            ) : (
              <Link key={item.titulo} href={item.to} className="v5-perk-card" style={{ "--c": item.color } as React.CSSProperties}>
                {content}
              </Link>
            );
          })}
        </div>
      </section>

      {/* 4. ARENA TOP 100 JUGADORES + TOP 3 DEL CIRCUITO + ESTADÍSTICAS GENERALES */}
      <section id="top-jugadores" className="wrap pb-16 pt-4 scroll-mt-24">
        <div className="v5-top-shell" data-testid="rankeds-top-arena">
          <div className="v5-top-header">
            <div className="v5-top-title-wrap">
              <span className="v5-top-bar" aria-hidden="true" />
              <div>
                <div className="v5-top-eyebrow">Rankings</div>
                <h2 className="v5-top-title">
                  TOP 100 <span style={{ color: "var(--rojo)" }}>{vista === "equipos" ? "EQUIPOS" : "JUGADORES"}</span>
                </h2>
                <p className="small muted">Los mejores jugadores y equipos de la comunidad VANTS.</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="v5-top-filters" role="tablist" aria-label="Modo de clasificación">
                {([
                  ["xp", "XP VANTS"],
                  ["faceit", "FACEIT · CS2"],
                  ["equipos", "Equipos"],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={vista === id}
                    className={"v5-top-pill" + (vista === id ? " activo" : "")}
                    onClick={() => { setVista(id); setPage(1); }}
                    data-testid={"top-tab-" + id}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <input
                type="search"
                className="input h-9 w-full sm:w-52 text-xs"
                placeholder={vista === "equipos" ? "Buscar equipo…" : "Buscar jugador o rango…"}
                aria-label="Buscar en el ranking"
                value={busqueda}
                onChange={(e) => { setBusqueda(e.target.value); setPage(1); }}
                data-testid="input-buscar-top"
              />
            </div>
          </div>

          <div className="v5-top-body">
            {/* TABLA PRINCIPAL */}
            <div className="v5-top-table-wrap">
              {rankingQ.isLoading && vista !== "equipos" ? (
                <Skel n={4} />
              ) : vista === "equipos" ? (
                teamsQ.isLoading ? (
                  <Skel n={3} />
                ) : pageTeams.length === 0 ? (
                  <Empty code="equipos · 0" title="Sin equipos que coincidan" text="Prueba otro filtro o crea tu equipo en Torneos." />
                ) : (
                  <div className="v5-top-list" data-testid="rankeds-top-equipos">
                    <div className="v5-top-thead equipos">
                      <span>#</span>
                      <span>Equipo</span>
                      <span>Juego</span>
                      <span>Región</span>
                      <span className="text-right">Tag</span>
                    </div>
                    {pageTeams.map((t, idx) => {
                      const pos = startIdx + idx + 1;
                      const tierCls = pos <= 3 ? ` top-${pos}` : "";
                      return (
                        <Link
                          key={t.slug}
                          href={t.slug === "vants" ? "/equipo-vants" : "/equipos/" + t.slug}
                          className={"v5-top-row equipos" + tierCls}
                        >
                          <span className={"v5-rank-pos" + tierCls}>{pos}</span>
                          <span className="flex items-center gap-3 min-w-0">
                            <span className="v5-row-av">
                              {t.logo_url ? <img src={assetUrl(t.logo_url) || t.logo_url} alt="" loading="lazy" /> : <span>{(t.tag || t.name).slice(0, 2).toUpperCase()}</span>}
                            </span>
                            <span className="font-semibold truncate">{t.name}</span>
                          </span>
                          <span className="small muted uppercase">{t.game_slug || "Multi"}</span>
                          <span className="small muted">{t.region || "LATAM"}</span>
                          <span className="num font-semibold text-right">{t.tag || "—"}</span>
                        </Link>
                      );
                    })}
                  </div>
                )
              ) : pageRows.length === 0 ? (
                <Empty code="rankeds · 0" title="Sin jugadores en esta vista" text="Juega torneos, misiones o vincula FACEIT para aparecer en el Top 100." />
              ) : (
                <div className="v5-top-list" data-testid="rankeds-top">
                  <div className="v5-top-thead">
                    <span>#</span>
                    <span>Jugador</span>
                    <span>Rango</span>
                    <span className="text-right">{vista === "faceit" ? "ELO" : "Puntos"}</span>
                    <span className="text-right hidden sm:block">Partidas</span>
                    <span className="text-right hidden md:block">Winrate</span>
                  </div>
                  {pageRows.map((row) => {
                    const tierCls = row.pos <= 3 ? ` top-${row.pos}` : "";
                    const crownColor = row.pos === 1 ? "#F5C044" : row.pos === 2 ? "#CBD5E1" : "#D08A52";
                    const av = row.avatar ? assetUrl(row.avatar) || row.avatar : null;
                    const body = (
                      <>
                        <span className="flex items-center gap-1.5">
                          <span className={"v5-rank-pos" + tierCls}>{row.pos}</span>
                          {row.pos <= 3 && <CrownMini color={crownColor} />}
                        </span>
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span className="v5-row-av">
                            {av ? <img src={av} alt={row.nick} loading="lazy" referrerPolicy="no-referrer" /> : <img src={pub(VANTS_LOGO_PNG)} alt={row.nick} style={{ width: 20, height: 20, objectFit: "contain" }} loading="lazy" />}
                          </span>
                          <BanderaPais code={row.pais} size={18} />
                          <span className="font-semibold truncate">{row.nick}</span>
                          {row.fundador && <VerifiedBadge />}
                        </span>
                        <span className="flex items-center gap-2 min-w-0">
                          <EmblemaRango code={row.rango.code} size={26} />
                          <span className="truncate font-semibold small" style={{ color: row.rango.color }}>
                            {row.rango.nombre}
                          </span>
                        </span>
                        <span className="num font-bold text-right">{row.puntos.toLocaleString("es-VE")}</span>
                        <span className="num muted text-right hidden sm:block">{row.partidas != null ? row.partidas.toLocaleString("es-VE") : "—"}</span>
                        <span className="num text-right hidden md:block" style={{ color: row.winrate != null && row.winrate >= 50 ? "var(--ok)" : "var(--blanco)" }}>
                          {row.winrate != null ? `${row.winrate}%` : "—"}
                        </span>
                      </>
                    );

                    return row.pid ? (
                      <Link key={`${vista}-${row.pos}-${row.nick}`} href={"/u/" + row.pid} className={"v5-top-row" + tierCls}>
                        {body}
                      </Link>
                    ) : (
                      <div key={`${vista}-${row.pos}-${row.nick}`} className={"v5-top-row" + tierCls}>
                        {body}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* PAGINACIÓN */}
              {totalItems > 0 && (
                <div className="v5-top-footer">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      className="v5-page-btn"
                      disabled={currentPage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      aria-label="Página anterior"
                    >
                      ‹
                    </button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).slice(0, 5).map((n) => (
                      <button
                        key={n}
                        type="button"
                        className={"v5-page-btn" + (n === currentPage ? " activo" : "")}
                        onClick={() => setPage(n)}
                      >
                        {n}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="v5-page-btn"
                      disabled={currentPage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      aria-label="Página siguiente"
                    >
                      ›
                    </button>
                  </div>
                  <span className="text-xs muted num">
                    Mostrando {startIdx + 1} - {Math.min(startIdx + PAGE_SIZE, totalItems)} de {totalItems}
                  </span>
                </div>
              )}
            </div>

            {/* COLUMNA DERECHA: TOP 3 DEL CIRCUITO + ESTADÍSTICAS GENERALES */}
            <aside className="v5-top-aside">
              <div className="v5-aside-card">
                <div className="v5-aside-head">
                  <CrownMini color="#F5C044" />
                  <span>TOP 3 DEL CIRCUITO</span>
                  <span className="v5-aside-slashes" aria-hidden="true">//</span>
                </div>
                <PodioTarjetas filas={podioFilas} modo={vista === "faceit" ? "faceit" : "xp"} />
              </div>

              <div className="v5-aside-card v5-stats-card" data-testid="rankeds-stats-generales">
                <div className="v5-aside-head">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--rojo)" strokeWidth="2.4" aria-hidden="true">
                    <path d="M4 20V13M10 20V7M16 20V11M22 20V4" strokeLinecap="round" />
                  </svg>
                  <span>ESTADÍSTICAS GENERALES</span>
                  <span className="v5-aside-slashes" aria-hidden="true">//</span>
                </div>
                <div className="v5-stats-grid">
                  <div className="v5-stat-item">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.8" aria-hidden="true">
                      <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <path d="M22 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
                    </svg>
                    <div className="v5-stat-val num">{totalJugadores.toLocaleString("es-VE")}</div>
                    <div className="v5-stat-lbl">Jugadores</div>
                  </div>
                  <div className="v5-stat-item">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.8" aria-hidden="true">
                      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0zM17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <div className="v5-stat-val num">{totalPartidas.toLocaleString("es-VE")}</div>
                    <div className="v5-stat-lbl">Partidas</div>
                  </div>
                  <div className="v5-stat-item">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.8" aria-hidden="true">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18" />
                    </svg>
                    <div className="v5-stat-val num">{totalEquipos.toLocaleString("es-VE")}</div>
                    <div className="v5-stat-lbl">Equipos</div>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
