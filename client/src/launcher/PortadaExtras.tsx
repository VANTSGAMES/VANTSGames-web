import { useEffect, useMemo, useState } from "react";
import { openInApp, type DirectoItem, type TorneoDesktopItem } from "./vantsApi";
import { cargarColecciones, cargarSkins, type ColeccionCat, type SkinCat } from "./valorantCatalogo";

/**
 * Pantallas de la portada que no son del tracker: Directos, Tienda, Torneos y Clips.
 * Mismo marco y estilo que el tracker de VALORANT; todo con datos reales del launcher.
 */

export interface ClipPortada {
  id: string;
  title: string;
  game: string;
  author: string;
  when: string;
  thumb: string | null;
  badge: string;
  source: "local" | "comunidad";
  onPlay: () => void;
}

const fmt = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString("es-ES"));
const iniciales = (s: string) => s.replace(/[^\p{L}\p{N} ]/gu, "").split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase() || "V";

function Mini({ src, alt, className }: { src: string | null; alt: string; className: string }) {
  const [mal, setMal] = useState(false);
  useEffect(() => setMal(false), [src]);
  if (!src || mal) return <span className={className + " vx-sin-arte"}>{iniciales(alt)}</span>;
  return <img src={src} alt={alt} className={className} referrerPolicy="no-referrer" onError={() => setMal(true)} />;
}

/* ───────────── Directos ───────────── */
export function VistaDirectos({ directos, ver, filtro }: { directos: DirectoItem[]; ver: (d: DirectoItem) => void; filtro: string }) {
  const vivos = useMemo(() => directos.filter((d) => d.en_vivo).sort((a, b) => (b.espectadores || 0) - (a.espectadores || 0)), [directos]);
  const lista = filtro === "vivo" ? vivos : directos;
  const [sel, setSel] = useState<string | null>(null);
  const d = vivos.find((x) => x.canal === sel) || vivos[0] || null;
  const total = vivos.reduce((s, x) => s + (x.espectadores || 0), 0);
  return (
    <div className="vx vx-directos">
      <div className="vx-titulo-seccion"><h2>DIRECTOS</h2><span className="vx-pill">VANTS · {vivos.length ? `${vivos.length} EN VIVO AHORA` : "NADIE EN VIVO AHORA"}</span></div>
      <div className="vx-dir-grid">
        <div className="vx-dir-izq">
          <section className="vx-card vx-dir-player">
            {d ? (
              <button type="button" className="vx-dir-pantalla" onClick={() => ver(d)} aria-label={`Ver a ${d.nombre}`}>
                <Mini src={d.miniatura} alt={d.nombre} className="vx-dir-thumb" />
                <span className="vx-dir-sombra" />
                <span className="vx-dir-info">
                  <span className="vx-dir-live"><b>EN VIVO</b><em>{fmt(d.espectadores)} ESPECTADORES</em></span>
                  <strong>{d.nombre}{d.titulo ? ` · ${d.titulo}` : ""}</strong>
                  <small>{(d.juego || "VANTS").toUpperCase()} · {d.plataforma.toUpperCase()}</small>
                </span>
                <span className="vx-dir-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg></span>
                <span className="vx-dir-barra"><i style={{ width: "100%" }} /><small>Toca para ver el directo dentro de VANTS</small></span>
              </button>
            ) : (
              <div className="vx-dir-vacio">
                <strong>Nadie está en directo ahora</strong>
                <p>Cuando un creador de VANTS empiece a transmitir en Twitch o Kick aparece aquí y lo puedes ver sin salir del launcher.</p>
              </div>
            )}
          </section>
          <section className="vx-card">
            <div className="vx-cab"><h3>CANALES EN VIVO</h3><span className="vx-link-gris">{vivos.length} canales · {fmt(total)} espectadores</span></div>
            {vivos.length ? (
              <div className="vx-dir-canales">
                {vivos.slice(0, 6).map((x, i) => (
                  <button key={x.canal} type="button" className={"vx-dir-canal c" + (i % 3) + (d?.canal === x.canal ? " activo" : "")} onClick={() => setSel(x.canal)}>
                    <Mini src={x.miniatura} alt={x.nombre} className="vx-dir-canal-av" />
                    <span><strong>{x.nombre}</strong><small>{fmt(x.espectadores)} espectadores</small><em>{(x.juego || x.plataforma).toUpperCase()}</em></span>
                    <i />
                  </button>
                ))}
              </div>
            ) : <p className="vx-vacio">No hay canales en vivo en este momento.</p>}
          </section>
        </div>
        <aside className="vx-card vx-dir-lado">
          <div className="vx-cab"><h3>CANALES VANTS</h3><span className="vx-link-gris">{directos.length} canales</span></div>
          <ul className="vx-dir-lista">
            {lista.map((x) => (
              <li key={x.plataforma + x.canal}>
                <button type="button" onClick={() => (x.en_vivo ? setSel(x.canal) : openInApp(x.url))}>
                  <i className={x.en_vivo ? "vivo" : ""} />
                  <strong>{x.nombre}</strong>
                  <small>{x.en_vivo ? `${fmt(x.espectadores)} · ${x.juego || "En vivo"}` : `Desconectado · ${x.plataforma}`}</small>
                </button>
              </li>
            ))}
            {!lista.length && <li className="vx-vacio">Sin canales.</li>}
          </ul>
          {d && <button type="button" className="vx-btn-rojo" onClick={() => ver(d)}>VER A {d.nombre.toUpperCase()}</button>}
        </aside>
      </div>
    </div>
  );
}

/* ───────────── Tienda ───────────── */
const TIENDA_VANTS = [
  { t: "PASE S4 · TEMPORADA", s: "Beneficios de temporada e insignia oficial.", c: "a" },
  { t: "VANTS PRO", s: "Cola prioritaria y torneos propios.", c: "b" },
  { t: "PACKS DE CRÉDITOS", s: "Créditos para clips IA y herramientas.", c: "c" },
  { t: "MERCH OFICIAL", s: "Jerseys, hoodies y accesorios VANTS.", c: "d" },
];
export function VistaTienda({ irPlanes }: { irPlanes: () => void }) {
  const [cols, setCols] = useState<ColeccionCat[]>([]);
  const [skins, setSkins] = useState<SkinCat[]>([]);
  const [i, setI] = useState(0);
  useEffect(() => { void cargarColecciones().then(setCols); void cargarSkins().then(setSkins); }, []);
  // En español el arma va primero («Vandal Araxys»); en inglés, al revés («Araxys Vandal»).
  const piezasDe = (col: ColeccionCat) => {
    const n = col.nombre.toLowerCase();
    return skins.filter((s) => { const x = s.nombre.toLowerCase(); return x.endsWith(" " + n) || x.startsWith(n + " "); });
  };
  // Solo colecciones cuyas piezas se reconocen en el catálogo de skins.
  const lista = useMemo(() => {
    const con = cols.filter((col) => piezasDe(col).length >= 3);
    return con.length ? con.slice(0, 40) : cols.slice(0, 40);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cols, skins]);
  const c = lista[i % Math.max(1, lista.length)];
  const contenido = useMemo(() => (c ? piezasDe(c).slice(0, 5) : []), [c, skins]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="vx vx-tienda">
      <div className="vx-titulo-seccion"><h2>TIENDA</h2><span className="vx-pill">COLECCIONES DE VALORANT · TIENDA VANTS MUY PRONTO</span></div>
      <div className="vx-ti-grid">
        <div className="vx-ti-izq">
          <section className="vx-card vx-ti-heroe">
            <div className="vx-ti-heroe-txt">
              <span className="vx-sub">COLECCIÓN DESTACADA</span>
              <div className="vx-nombre">{c ? c.nombre.toUpperCase() : "…"}</div>
              <span className="vx-sub">{contenido.length ? `INCLUYE: ${contenido.map((s) => s.nombre.replace(new RegExp(c?.nombre || "", "i"), "").trim().toUpperCase()).join(", ")}` : "CATÁLOGO OFICIAL DE VALORANT"}</span>
              <div className="vx-fila-cajas">
                <div className="vx-kpi caja"><small>Piezas</small><strong>{contenido.length || "—"}</strong></div>
                <div className="vx-kpi caja"><small>Colecciones</small><strong>{cols.length || "—"}</strong></div>
                <div className="vx-kpi caja"><small>Se compra en</small><strong>VALORANT</strong></div>
              </div>
            </div>
            {c?.icono && <img src={c.icono} alt="" className="vx-ti-arte" />}
          </section>
          <section className="vx-card">
            <div className="vx-cab"><h3>CONTENIDO DE LA COLECCIÓN</h3><span className="vx-link-gris">Arte oficial</span></div>
            <div className="vx-ti-piezas">
              {contenido.map((s) => (
                <div key={s.nombre} className="vx-ti-pieza"><strong>{s.nombre.toUpperCase()}</strong><img src={s.icono} alt="" /></div>
              ))}
              {!contenido.length && <p className="vx-vacio">Elige otra colección para ver sus piezas.</p>}
              <button type="button" className="vx-ti-otra" onClick={() => setI((x) => (lista.length ? (x + 1) % lista.length : 0))}>
                <strong>OTRA COLECCIÓN →</strong><small>{c ? `${(i % lista.length) + 1} de ${lista.length}` : ""}</small>
              </button>
            </div>
          </section>
        </div>
        <aside className="vx-card vx-ti-lado">
          <div className="vx-cab"><h3>TIENDA VANTS</h3><span className="vx-pill oscuro">MUY PRONTO</span></div>
          {TIENDA_VANTS.map((x) => (
            <div key={x.t} className={"vx-ti-oferta " + x.c}>
              <img src="/brand/vants-mark.png" alt="" />
              <strong>{x.t}</strong>
              <small>{x.s}</small>
            </div>
          ))}
          <button type="button" className="vx-btn-rojo" onClick={irPlanes}>VER PLANES ACTIVOS →</button>
        </aside>
      </div>
    </div>
  );
}

/* ───────────── Torneos ───────────── */
const ESTADO: Record<string, string> = { ongoing: "EN CURSO", upcoming: "PRÓXIMO", finished: "FINALIZADO" };
function premio(p?: TorneoDesktopItem["prize"]) {
  if (!p) return "Puntos VANTS";
  if (p.label) return p.label;
  if (p.value && p.value > 0) return `${p.value.toLocaleString("es-ES")} ${p.currency || "USD"}`;
  return "Puntos VANTS";
}
function cuenta(iso?: string | null) {
  if (!iso) return "Por anunciar";
  const ms = Date.parse(iso) - Date.now();
  if (Number.isNaN(ms)) return "Por anunciar";
  if (ms <= 0) return new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
  const d = Math.floor(ms / 86_400_000), h = Math.floor((ms % 86_400_000) / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000);
  return d ? `${d}D ${h}H ${m}M` : `${h}H ${m}M`;
}
export function VistaTorneos({ torneos, filtro, crear }: { torneos: TorneoDesktopItem[]; filtro: string; crear: () => void }) {
  const orden = useMemo(() => {
    const peso = (t: TorneoDesktopItem) => (t.estado === "ongoing" ? 0 : t.estado === "upcoming" ? 1 : 2);
    return [...torneos].sort((a, b) => peso(a) - peso(b) || (Date.parse(a.inicia_at || "") || 0) - (Date.parse(b.inicia_at || "") || 0));
  }, [torneos]);
  const lista = filtro === "todos" ? orden : orden.filter((t) => t.estado === filtro);
  const [sel, setSel] = useState<string | null>(null);
  const t = orden.find((x) => x.slug === sel) || orden.find((x) => x.game?.slug === "valorant" && x.estado !== "finished") || orden[0] || null;
  const abrir = (x: TorneoDesktopItem) => openInApp(`https://vants.cc/torneos/${x.slug}`);
  return (
    <div className="vx vx-torneos">
      <div className="vx-titulo-seccion"><h2>TORNEOS Y CAMPEONATOS</h2><span className="vx-pill">{orden.filter((x) => x.estado !== "finished").length} ABIERTOS</span></div>
      <div className="vx-to-grid">
        <div className="vx-to-izq">
          <section className="vx-card vx-to-heroe">
            {t ? (
              <>
                <div className="vx-to-heroe-txt">
                  <strong className="vx-to-nombre">{t.nombre.toUpperCase()}</strong>
                  <span className="vx-sub">{(t.formato || "5v5").toUpperCase()} · {(t.game?.nombre || t.game?.slug || "VANTS").toUpperCase()}</span>
                  <div className="vx-to-datos">
                    <div className="vx-to-premio"><small>PREMIO</small><strong>{premio(t.prize)}</strong></div>
                    <div><small>{t.estado === "finished" ? "TERMINÓ" : "EMPIEZA EN"}</small><strong>{cuenta(t.inicia_at)}</strong></div>
                    <div><small>REGIÓN</small><strong>{(t.region || "LATAM").toUpperCase()}</strong></div>
                  </div>
                  <div className="vx-to-botones">
                    <button type="button" className="vx-to-inscribir" onClick={() => abrir(t)}><strong>✕ INSCRIBIR EQUIPO</strong><small>{t.inscritos ?? 0}/{t.max_equipos ?? 16} equipos inscritos</small></button>
                    <button type="button" className="vx-to-ver" onClick={() => abrir(t)}>VER TORNEO</button>
                  </div>
                </div>
                <img src="/img/ui/hero-vants.jpg" alt="" className="vx-to-arte" />
              </>
            ) : (
              <div className="vx-dir-vacio">
                <strong>No hay torneos publicados</strong>
                <p>Crea el tuyo en vants.cc con brackets automáticos y resultados en vivo.</p>
                <button type="button" className="vx-btn-rojo" onClick={crear}>CREAR TORNEO</button>
              </div>
            )}
          </section>
          <section className="vx-card">
            <div className="vx-cab"><h3>CALENDARIO DE TORNEOS</h3><button type="button" className="vx-link" onClick={crear}>Crear torneo</button></div>
            <div className="vx-to-etapas">
              {orden.slice(0, 4).map((x, i) => (
                <button key={x.slug} type="button" className={"vx-to-etapa " + x.estado + (t?.slug === x.slug ? " activo" : "")} onClick={() => setSel(x.slug)}>
                  <small>{i + 1}. {x.inicia_at ? new Date(x.inicia_at).toLocaleDateString("es-ES", { day: "numeric", month: "short" }) : "Por anunciar"}</small>
                  <strong>{x.nombre.toUpperCase()}</strong>
                  <em>• {ESTADO[x.estado] || x.estado.toUpperCase()}</em>
                </button>
              ))}
            </div>
            {t && (
              <div className="vx-to-plazas">
                <span>PLAZAS: <b>{t.inscritos ?? 0} / {t.max_equipos ?? 16} EQUIPOS</b></span>
                <span className="vx-to-barra"><i style={{ width: `${Math.min(100, ((t.inscritos ?? 0) / (t.max_equipos || 16)) * 100)}%` }} /></span>
              </div>
            )}
          </section>
        </div>
        <aside className="vx-card vx-to-lado">
          <div className="vx-cab"><h3>TODOS LOS TORNEOS</h3><span className="vx-link-gris">{lista.length}</span></div>
          <ul className="vx-to-lista">
            {lista.map((x) => (
              <li key={x.slug}>
                <button type="button" className={(t?.slug === x.slug ? "activo " : "") + x.estado} onClick={() => setSel(x.slug)}>
                  <span><strong>{x.nombre}</strong><small>{(x.game?.nombre || x.game?.slug || "VANTS")} · {x.region || "LATAM"} · {premio(x.prize)}</small></span>
                  <em>{ESTADO[x.estado] || x.estado}</em>
                </button>
              </li>
            ))}
            {!lista.length && <li className="vx-vacio">No hay torneos en esta lista.</li>}
          </ul>
        </aside>
      </div>
    </div>
  );
}

/* ───────────── Clips ───────────── */
export function VistaClips({ clips, filtro, irClipper, espacioMb }: { clips: ClipPortada[]; filtro: string; irClipper: () => void; espacioMb: number }) {
  const lista = filtro === "mis" ? clips.filter((c) => c.source === "local") : filtro === "comunidad" ? clips.filter((c) => c.source === "comunidad") : clips;
  const [sel, setSel] = useState<string | null>(null);
  const c = lista.find((x) => x.id === sel) || lista[0] || null;
  return (
    <div className="vx vx-clips">
      <div className="vx-titulo-seccion"><h2>{c ? `CLIP DESTACADO · ${c.title.toUpperCase()}` : "CLIPS"}</h2><span className="vx-pill">{clips.length} CLIPS GUARDADOS</span></div>
      <div className="vx-dir-grid">
        <div className="vx-dir-izq">
          <section className="vx-card vx-dir-player">
            {c ? (
              <>
                <button type="button" className="vx-dir-pantalla" onClick={c.onPlay} aria-label={`Reproducir ${c.title}`}>
                  <Mini src={c.thumb} alt={c.title} className="vx-dir-thumb" />
                  <span className="vx-dir-sombra" />
                  <span className="vx-dir-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg></span>
                  <span className="vx-dir-barra"><i style={{ width: "0%" }} /><small>Toca para reproducir</small></span>
                </button>
                <div className="vx-cl-meta">
                  <span>JUEGO: <b>{c.game.toUpperCase()}</b> · {c.author} · {c.when}</span>
                  <button type="button" className="vx-cl-btn" onClick={c.onPlay}>▶ REPRODUCIR</button>
                </div>
              </>
            ) : (
              <div className="vx-dir-vacio">
                <strong>Todavía no tienes clips</strong>
                <p>VANTS Clipper guarda tus mejores jugadas mientras juegas. Actívalo y aparecerán aquí.</p>
              </div>
            )}
          </section>
          <section className="vx-card">
            <div className="vx-cab"><h3>AJUSTES Y HERRAMIENTAS</h3></div>
            <div className="vx-cl-herr">
              <div className="vx-cl-dato"><small>CLIPS LOCALES</small><strong>{clips.filter((x) => x.source === "local").length}</strong></div>
              <div className="vx-cl-dato"><small>ESPACIO USADO</small><strong>{espacioMb >= 1024 ? `${(espacioMb / 1024).toFixed(1)} GB` : `${Math.round(espacioMb)} MB`}</strong></div>
              <button type="button" className="vx-jugar" onClick={irClipper}><strong>✕ ABRIR VANTS CLIPPER</strong><small>Graba, recorta y comparte tus jugadas</small></button>
            </div>
          </section>
        </div>
        <aside className="vx-card vx-dir-lado">
          <div className="vx-cab"><h3>CLIPS RECIENTES</h3><span className="vx-link-gris">{lista.length}</span></div>
          <ul className="vx-cl-lista">
            {lista.slice(0, 30).map((x) => (
              <li key={x.id}>
                <button type="button" className={c?.id === x.id ? "activo" : undefined} onClick={() => setSel(x.id)}>
                  <Mini src={x.thumb} alt={x.title} className="vx-cl-mini" />
                  <span><strong>{x.title.toUpperCase()}</strong><small>{x.game} · {x.when}</small><em>{x.badge}</em></span>
                </button>
              </li>
            ))}
            {!lista.length && <li className="vx-vacio">Sin clips en esta lista.</li>}
          </ul>
        </aside>
      </div>
    </div>
  );
}
