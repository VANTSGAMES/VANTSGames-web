import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { JUEGOS } from "@/lib/juegos";
import { pub, type Team } from "@/lib/api";
import { useDirectosLive } from "@/components/DirectosLive";

/**
 * Patrocinadores VANTS: por qué patrocinar, alcance con cifras reales de la
 * plataforma, niveles de patrocinio y contacto. Sin marcas ni cifras inventadas:
 * la vitrina de patrocinadores se llena cuando haya acuerdos firmados.
 */

/** Correo comercial. Vacío = el botón lleva a la comunidad hasta que se configure. */
const CONTACTO_COMERCIAL = "";

const NIVELES = [
  { n: "Socio principal", c: "#FF1F3D", d: "Naming de la temporada y presencia en todo el ecosistema.", b: ["Nombre en el circuito y en cada torneo", "Logo en la web, VANTS PC y la app Android", "Activaciones en directos y redes", "Informe de alcance mensual"] },
  { n: "Oro", c: "#F5C044", d: "Torneo propio o premio patrocinado.", b: ["Torneo con tu marca", "Logo en brackets y retransmisiones", "Menciones en directos", "Informe de alcance por torneo"] },
  { n: "Plata", c: "#C9D3DE", d: "Visibilidad constante en la comunidad.", b: ["Logo en la página de patrocinadores", "Publicaciones en redes", "Códigos y sorteos para jugadores"] },
  { n: "Comunidad", c: "#3DDC84", d: "Marcas y creadores que apoyan la escena local.", b: ["Mención en la comunidad", "Participación en eventos", "Insignia de partner en la plataforma"] },
];

function Cifra({ n, l }: { n: string; l: string }) {
  return <div className="a4-cifra"><div className="a4-cifra-n num">{n}</div><div className="small muted">{l}</div></div>;
}

export default function Patrocinadores() {
  const teams = useApi<{ data: Team[] }>("/api/teams");
  const jug = useApi<{ jugadores: unknown[] }>("/int/jugadores");
  const { liveCount } = useDirectosLive();
  const contacto = CONTACTO_COMERCIAL ? "mailto:" + CONTACTO_COMERCIAL + "?subject=" + encodeURIComponent("Patrocinio VANTS") : "/comunidad";

  return (
    <>
      <section className="v4-pat-hero">
        <img src={pub("img/arena.webp")} alt="" aria-hidden className="v4-pat-img" />
        <div className="wrap relative py-16 md:py-24">
          <div className="eyebrow">Patrocinadores</div>
          <h1 className="d-hero mt-4" style={{ fontSize: "clamp(2.6rem, 7vw, 5.5rem)" }}>Crece con la escena<br /><span className="texto-degradado">competitiva</span></h1>
          <p className="lead mt-6">VANTS conecta marcas con jugadores, equipos y creadores de Latinoamérica: torneos, directos, apps propias y una comunidad que compite cada semana.</p>
          <div className="flex flex-wrap gap-3 mt-8">
            <a href={contacto} className="btn btn-rojo a4-btn-grande" data-testid="pat-contacto">Quiero patrocinar</a>
            <a href="#niveles" className="btn a4-btn-grande">Ver niveles</a>
          </div>
        </div>
      </section>

      <div className="wrap a4-cifras-wrap">
        <div className="a4-cifras" data-testid="pat-alcance">
          <Cifra n={jug.data ? String(jug.data.jugadores.length) : "—"} l="Jugadores en la sala" />
          <Cifra n={teams.data ? String(teams.data.data.length) : "—"} l="Equipos del circuito" />
          <Cifra n={String(JUEGOS.length)} l="Juegos del circuito" />
          <Cifra n={String(liveCount)} l="Directos ahora" />
        </div>
      </div>

      <section className="wrap py-14">
        <div className="eyebrow mb-2">Por qué VANTS</div>
        <h2 className="d-2 mb-6">Tu marca donde <span style={{ color: "var(--rojo)" }}>se compite</span></h2>
        <div className="grid gap-3 md:grid-cols-3">
          {[
            ["Audiencia que juega", "Jugadores registrados con perfil, equipo y estadísticas verificadas de FACEIT y Riot."],
            ["Ecosistema propio", "Web, VANTS PC + Clipper y app Android: tu marca en cada pantalla del jugador."],
            ["Medible", "Informes de alcance con datos reales de inscripciones, directos y visitas."],
          ].map(([t, d]) => (
            <div key={t} className="bento-card" style={{ minHeight: 160 }}>
              <div className="d-3">{t}</div>
              <p className="muted small">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="niveles" className="wrap py-10 scroll-mt-24">
        <div className="eyebrow mb-2">Niveles</div>
        <h2 className="d-2 mb-6">Elige cómo <span style={{ color: "var(--rojo)" }}>sumarte</span></h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="pat-niveles">
          {NIVELES.map((v, i) => (
            <div key={v.n} className={"v4-nivel" + (i === 0 ? " destacado" : "")} style={{ "--c": v.c } as React.CSSProperties}>
              <div className="d-3" style={{ color: v.c }}>{v.n}</div>
              <p className="small muted">{v.d}</p>
              <ul className="grid gap-2 mt-2">
                {v.b.map((x) => <li key={x} className="small flex gap-2"><span style={{ color: v.c }}>◆</span>{x}</li>)}
              </ul>
              <a href={contacto} className={"btn btn-sm mt-auto " + (i === 0 ? "btn-rojo" : "")}>Consultar</a>
            </div>
          ))}
        </div>
      </section>

      <section className="wrap py-10">
        <div className="eyebrow mb-2">Nuestros patrocinadores</div>
        <div className="v4-vitrina" data-testid="pat-vitrina">
          <div className="d-3">Este espacio es para tu marca</div>
          <p className="muted small">Los patrocinadores oficiales de la temporada aparecerán aquí.</p>
          <a href={contacto} className="link-arrow">Reservar el primer lugar →</a>
        </div>
      </section>

      <section className="wrap py-14">
        <div className="a4-final">
          <div className="relative grid gap-6 md:grid-cols-[1.4fr_1fr] items-center">
            <div>
              <div className="eyebrow">Hablemos</div>
              <h2 className="d-1 mt-3">Arma tu <span className="texto-degradado">temporada</span> con VANTS</h2>
              <p className="lead mt-4">Te preparamos una propuesta a medida: torneo propio, premios, activaciones en directos o presencia en las apps.</p>
            </div>
            <div className="grid gap-3">
              <a href={contacto} className="btn btn-rojo a4-btn-grande w-full">Quiero patrocinar</a>
              <Link href="/torneos" className="btn a4-btn-grande w-full">Ver torneos</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
