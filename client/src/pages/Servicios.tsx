import { Link } from "wouter";

/**
 * Servicios VANTS: vitrina corta de los servicios web que ofrece VANTS GAMES
 * (creación, soporte y optimización). El detalle, los planes y el asistente 24/7
 * viven en la web de servicios (repo feispla/VANTS-servicios); aquí solo se muestra
 * el resumen y se enlaza. Precios "desde": coinciden con los planes de esa web.
 */

/** URL de la web de servicios. Vacío = el botón lleva a la comunidad hasta que se publique. */
const SITIO_SERVICIOS = "";

/** Métodos de pago (coinciden con la web de servicios). Los datos de cobro se entregan al contratar, nunca se publican. */
const PAGOS = [
  ["Pago móvil (Venezuela)", "Pago en bolívares a la tasa oficial del día."],
  ["Transferencia bancaria (Venezuela)", "Transferencia en bolívares a la tasa oficial del día."],
  ["USDT por Binance Pay", "Pago en dólares digitales, confirmación rápida."],
 feat/servicios-vitrina
  ["Zinli y PayPal", "Para clientes fuera de Venezuela."],

  ["Zinli, Wally y PayPal", "Billeteras digitales para pagar en dólares."],
 main
];

const SERVICIOS = [
  {
    n: "Creación de páginas web", c: "#FF1F3D", desde: "$150", per: "pago único",
    d: "Diseñamos y construimos la web de tu negocio con tu estilo, lista para publicar.",
    b: ["Desde una página hasta 10 páginas", "Adaptada a móvil", "SEO básico para buscadores", "Opción con asistente 24/7"],
  },
  {
    n: "Soporte del servicio", c: "#F5C044", desde: "$15", per: "al mes",
    d: "Cambios, correcciones y ayuda mensual para que tu web siempre funcione.",
    b: ["Corrección de fallas", "Cambios de textos e imágenes", "Revisión mensual de velocidad", "Atención con respuesta rápida"],
  },
  {
    n: "Optimización de la web", c: "#3DDC84", desde: "$60", per: "pago único",
    d: "Más velocidad, mejor posicionamiento y una web que se ve bien en el móvil.",
    b: ["Diagnóstico de velocidad y SEO técnico", "Mejoras de imágenes y carga", "Informe de antes y después"],
  },
];

export default function Servicios() {
  const destino = SITIO_SERVICIOS || "/comunidad";

  return (
    <>
      <section className="v4-pat-hero">
        <div className="wrap relative py-16 md:py-24">
          <div className="eyebrow">Servicios</div>
          <h1 className="d-hero mt-4" style={{ fontSize: "clamp(2.6rem, 7vw, 5.5rem)" }}>Tu negocio<br /><span className="texto-degradado">en la web</span></h1>
          <p className="lead mt-6">¿Quieres una página web para tu negocio? VANTS GAMES la crea, la cuida y la optimiza. Además, un asistente con voz atiende a tus clientes las 24 horas y sincroniza todo con Discord y WhatsApp.</p>
          <div className="flex flex-wrap gap-3 mt-8">
            <a href={destino} className="btn btn-rojo a4-btn-grande" data-testid="srv-ver">Ver planes y precios</a>
            <a href="#servicios" className="btn a4-btn-grande">Ver servicios</a>
          </div>
        </div>
      </section>

      <section id="servicios" className="wrap py-14 scroll-mt-24">
        <div className="eyebrow mb-2">Qué ofrecemos</div>
        <h2 className="d-2 mb-6">Tres servicios, <span style={{ color: "var(--rojo)" }}>un solo equipo</span></h2>
        <div className="grid gap-3 md:grid-cols-3" data-testid="srv-lista">
          {SERVICIOS.map((v, i) => (
            <div key={v.n} className={"v4-nivel" + (i === 0 ? " destacado" : "")} style={{ "--c": v.c } as React.CSSProperties}>
              <div className="d-3" style={{ color: v.c }}>{v.n}</div>
              <div className="d-2 num">Desde {v.desde} <span className="small muted">{v.per}</span></div>
              <p className="small muted">{v.d}</p>
              <ul className="grid gap-2 mt-2">
                {v.b.map((x) => <li key={x} className="small flex gap-2"><span style={{ color: v.c }}>◆</span>{x}</li>)}
              </ul>
              <a href={destino} className={"btn btn-sm mt-auto " + (i === 0 ? "btn-rojo" : "")}>Ver detalle</a>
            </div>
          ))}
        </div>
      </section>

      <section className="wrap py-10">
        <div className="eyebrow mb-2">Incluido en el servicio</div>
        <h2 className="d-2 mb-6">Asistente <span style={{ color: "var(--rojo)" }}>24/7</span> con voz</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {[
            ["Responde a toda hora", "Atiende por texto y por voz las preguntas de tus clientes, de día y de noche."],
            ["Discord y WhatsApp", "Cada conversación queda enviada y sincronizada para que siempre estés en contacto."],
            ["Un asesor cuando hace falta", "El asistente pasa el caso a una persona del equipo cuando el cliente lo pide."],
          ].map(([t, d]) => (
            <div key={t} className="bento-card" style={{ minHeight: 140 }}>
              <div className="d-3">{t}</div>
              <p className="muted small">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="wrap py-10">
        <div className="eyebrow mb-2">Cómo se paga</div>
        <h2 className="d-2 mb-2">Pagas como te <span style={{ color: "var(--rojo)" }}>quede mejor</span></h2>
        <p className="muted small mb-6">En los pagos únicos, 50% para empezar y 50% al aprobar el resultado. Soporte y asistente se pagan por mes, sin permanencia.</p>
        <div className="grid gap-3 md:grid-cols-4" data-testid="srv-pagos">
          {PAGOS.map(([t, d]) => (
            <div key={t} className="bento-card" style={{ minHeight: 120 }}>
              <div className="d-3">{t}</div>
              <p className="muted small">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="wrap py-14">
        <div className="a4-final">
          <div className="relative grid gap-6 md:grid-cols-[1.4fr_1fr] items-center">
            <div>
              <div className="eyebrow">Hablemos</div>
              <h2 className="d-1 mt-3">Empecemos tu <span className="texto-degradado">web</span> hoy</h2>
              <p className="lead mt-4">Cuéntanos qué necesita tu negocio y te proponemos el plan que mejor encaja.</p>
            </div>
            <div className="grid gap-3">
              <a href={destino} className="btn btn-rojo a4-btn-grande w-full">Quiero mi web</a>
              <Link href="/comunidad" className="btn a4-btn-grande w-full">Hablar en la comunidad</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
