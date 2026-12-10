import { Link } from "wouter";

/**
 * Servicios VANTS (/servicios): página completa de creación web, soporte,
 * optimización y asistente 24/7. El contenido coincide con el catálogo
 * canónico de la web de servicios (repo feispla/VANTS-servicios,
 * src/data/catalogo.ts) para que precios y condiciones sean los mismos
 * que responde el asistente 24/7.
 */

/** Contacto directo de ventas (el mismo de la web de servicios). */
const WHATSAPP = "https://wa.me/584244248387?text=Hola%20VANTS%2C%20quiero%20una%20web%20para%20mi%20negocio";
/** Invitación al Discord de VANTS (misma que usa Juegos.tsx; local para no arrastrar ese módulo al chunk). */
const DISCORD_URL = "https://discord.gg/7HdrQffZUj";

/** Métodos de pago. Los datos de cobro se entregan al contratar, nunca se publican. */
const PAGOS = [
  ["Pago móvil (Venezuela)", "Pago en bolívares a la tasa oficial del día."],
  ["Transferencia bancaria (Venezuela)", "Transferencia en bolívares a la tasa oficial del día."],
  ["USDT por Binance Pay", "Pago en dólares digitales, confirmación rápida."],
  ["Zinli, Wally y PayPal", "Billeteras digitales para pagar en dólares."],
];

function Ico({ d }: { d: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
const Check = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: "var(--ok)", flex: "none" }}>
    <path d="M20 6L9 17l-5-5" />
  </svg>
);

/* ---------- Catálogo (coincide con VANTS-servicios/src/data/catalogo.ts) ---------- */
const SERVICIOS: { t: string; s: string; d: string }[] = [
  { t: "Creación de páginas web", s: "Diseñamos y construimos tu web completa con el estilo de tu negocio, lista para publicar.", d: "M4 4h16v12H4zM8 20h8M12 16v4" },
  { t: "Soporte del servicio", s: "Cambios, correcciones y ayuda mensual para que tu web siempre funcione.", d: "M14 4h6v6M20 4l-9 9M18 13v6H5V6h6" },
  { t: "Optimización de la web", s: "Más velocidad, mejor posicionamiento en buscadores y una web que se ve bien en el móvil.", d: "M13 2L4 14h6l-1 8 9-12h-6z" },
  { t: "Asistente 24/7 con voz", s: "Responde a tus clientes a toda hora y sincroniza todo con Discord y WhatsApp.", d: "M12 3a3 3 0 013 3v1a3 3 0 01-6 0V6a3 3 0 013-3zM19 10v2a7 7 0 01-14 0v-2M12 19v3M8 22h8" },
];

const PLANES_WEB = [
  { n: "Inicio", p: "$150", d: "Una página para presentar tu negocio.", i: ["1 página adaptable a móvil", "Diseño con tus colores y logo", "Botón de contacto a WhatsApp", "1 ronda de cambios"] },
  { n: "Negocio", p: "$350", d: "La web completa de tu negocio.", i: ["Hasta 5 secciones o páginas", "Formulario de contacto y mapa", "SEO básico para buscadores", "2 rondas de cambios"], top: true },
  { n: "Pro", p: "$700", d: "Web completa con asistente 24/7.", i: ["Hasta 10 páginas", "Asistente con voz 24/7", "Sincronización con Discord y WhatsApp", "3 rondas de cambios"] },
];
const PLANES_SOPORTE = [
  { n: "Básico", p: "$15/mes", d: "Para mantener tu web al día.", i: ["Corrección de fallas", "Hasta 2 cambios pequeños al mes", "Respuesta en 48 horas"] },
  { n: "Estándar", p: "$35/mes", d: "Soporte con revisión mensual.", i: ["Hasta 6 cambios al mes", "Revisión mensual de velocidad y errores", "Respuesta en 24 horas"] },
  { n: "Premium", p: "$70/mes", d: "Atención prioritaria.", i: ["Hasta 15 cambios al mes", "Asistente 24/7 incluido", "Prioridad en la atención"] },
];
const PLANES_OPT = [
  { n: "Diagnóstico", p: "$60", d: "Saber qué mejorar en tu web.", i: ["Informe de velocidad y SEO técnico", "Errores y problemas en móvil", "Lista de mejoras priorizada"] },
  { n: "Optimización completa", p: "$180", d: "Aplicamos las mejoras por ti.", i: ["Diagnóstico incluido", "Imágenes, carga y SEO técnico", "Informe de antes y después"] },
];

const PASOS = [
  { t: "Cuéntanos tu idea", s: "Nos dices qué necesitas y a quién va dirigida tu web." },
  { t: "Definimos el estilo", s: "Eliges colores, tipografía y secciones. Te mostramos una propuesta." },
  { t: "Construimos tu web", s: "La creamos y puedes ver el avance antes de publicar." },
  { t: "Activamos el asistente", s: "Conectamos el asistente de voz con tu Discord y WhatsApp." },
  { t: "Entrega y soporte", s: "Publicamos y seguimos atentos a lo que necesites." },
];

const ENTREGAS = [["Inicio", "5 días"], ["Negocio", "10 días"], ["Pro", "20 días"], ["Diagnóstico", "3 días"], ["Optimización completa", "7 días"]] as const;

const IA_VENTAJAS = [
  "Activo las 24 horas, todos los días",
  "Atiende por texto y por voz en tu web",
  "Información enviada y sincronizada a Discord y WhatsApp",
  "Pasa el caso a una persona cuando hace falta",
];
const IA_CANALES = [
  { t: "Texto y voz", s: "El cliente escribe o habla con el asistente desde tu web.", d: "M21 12a8 8 0 01-11.6 7.1L4 21l1.9-5.4A8 8 0 1121 12z" },
  { t: "Discord", s: "Cada consulta llega a tu servidor, en el canal que elijas.", d: "M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0z" },
  { t: "WhatsApp", s: "Las conversaciones también se sincronizan con tu WhatsApp.", d: "M21 12a8 8 0 01-11.6 7.1L4 21l1.9-5.4A8 8 0 1121 12zM9 10h.01M13 10h.01M9.5 13.5c1.5 1 3.5 1 5 0" },
  { t: "Equipo humano", s: "Un asesor toma el caso cuando el cliente lo pide.", d: "M16 11a4 4 0 10-8 0M4 21a8 8 0 0116 0M12 3v4" },
];

const TEMAS_SOPORTE = [
  ["Cambios en tu web", "Textos, imágenes, precios y secciones nuevas."],
  ["Fallas y errores", "Si algo no funciona, lo revisamos y lo corregimos."],
  ["Ajustes del asistente", "Respuestas, voz y horarios de atención."],
  ["Discord y WhatsApp", "Conexión, canales y avisos de tus clientes."],
  ["Pagos y facturación", "Planes, renovaciones y comprobantes."],
  ["Dudas generales", "Lo que necesites saber de tu servicio."],
] as const;

const FAQ = [
  { q: "¿Cuánto tarda en estar lista mi web?", a: "Plan Inicio: 5 días hábiles. Plan Negocio: 10 días hábiles. Plan Pro: 20 días hábiles. Diagnóstico: 3 días y Optimización completa: 7 días hábiles. Los días cuentan desde que recibimos el anticipo y tu material (logo, textos y fotos). Te confirmamos la fecha exacta antes de empezar." },
  { q: "¿Qué incluye el asistente de voz 24/7?", a: "Responde por texto y voz las preguntas de tus clientes, a toda hora, y comparte cada conversación con Discord y WhatsApp." },
  { q: "¿Cómo me llegan los mensajes de mis clientes?", a: "Se sincronizan en tu servidor de Discord y en WhatsApp, así puedes verlos y responder desde donde ya estás." },
  { q: "¿Qué métodos de pago aceptan?", a: "Pago móvil y transferencia bancaria en Venezuela (en bolívares, a la tasa oficial del día), USDT por Binance Pay, Zinli, Wally y PayPal. Los datos de cobro te los damos al contratar. En los pagos únicos pagas 50% para empezar y 50% al aprobar el resultado, antes de publicar. El Diagnóstico se paga completo por adelantado. El soporte y el asistente se pagan cada mes por adelantado, sin permanencia: los cancelas con 5 días de aviso." },
  { q: "¿Puedo pedir cambios después de la entrega?", a: "Sí. Los errores de lo entregado se corrigen gratis durante 15 días. Los ajustes posteriores van en tu plan de soporte según su cantidad de cambios al mes. Cada plan de creación incluye sus rondas de cambios antes de publicar, y una ronda adicional cuesta $20." },
  { q: "¿Y si quiero cancelar o que me devuelvan el dinero?", a: "Si cancelas antes de recibir el primer avance, te devolvemos el 100% del anticipo. Si cancelas después, el anticipo no se devuelve porque cubre el trabajo hecho, pero te entregamos todo lo avanzado. El Diagnóstico no se reembolsa una vez entregado el informe, y el mes de soporte en curso tampoco." },
];

/** Tarjeta de plan reutilizable (creación, soporte y optimización). */
function Plan({ n, p, d, i, top }: { n: string; p: string; d: string; i: string[]; top?: boolean }) {
  return (
    <div className={"a5-paso" + (top ? " " : "")} style={{ borderColor: top ? "rgba(255,31,61,0.5)" : undefined, boxShadow: top ? "0 0 0 1px rgba(255,31,61,0.35)" : undefined }}>
      {top && <span className="tag tag-rojo" style={{ position: "absolute", top: 12, right: 14 }}>Más pedido</span>}
      <div className="d-3">{n}</div>
      <div className="num" style={{ fontSize: "1.7rem", fontWeight: 700, color: top ? "var(--rojo)" : "#fff", lineHeight: 1.1 }}>{p}</div>
      <p className="small muted">{d}</p>
      <ul className="grid gap-2 mt-1">
        {i.map((x) => <li key={x} className="small flex items-center gap-2"><Check />{x}</li>)}
      </ul>
      <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className={"btn btn-sm mt-3 " + (top ? "btn-rojo" : "")}>Pedir este plan</a>
    </div>
  );
}

export default function Servicios() {
  return (
    <>
      {/* Hero */}
      <section className="a5-hero" data-testid="srv-hero">
        <div className="wrap grid justify-items-center text-center gap-6 py-16 md:py-24">
          <span className="a5-ceja reveal anim-1">VANTS Servicios</span>
          <h1 className="a5-titular reveal anim-2">
            Tu negocio,
            <span className="roja">en la web</span>
          </h1>
          <p className="lead reveal anim-3" style={{ maxWidth: "60ch" }}>
            VANTS GAMES crea, cuida y optimiza la web de tu negocio. Además, un asistente con voz atiende a tus clientes las 24 horas y sincroniza todo con Discord y WhatsApp.
          </p>
          <div className="a5-ctas reveal anim-4">
            <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="btn btn-rojo" data-testid="srv-pedir">Pedir mi web</a>
            <a href="#precios" className="btn">Ver precios</a>
          </div>
        </div>
      </section>

      {/* Qué ofrecemos */}
      <section id="servicios" className="wrap py-14 md:py-20 scroll-mt-24" data-testid="srv-lista">
        <div className="grid justify-items-center gap-3 mb-8">
          <span className="a5-ceja">Qué ofrecemos</span>
          <h2 className="a5-titulo-seccion">Todo lo que necesita <span className="roja">tu negocio</span></h2>
        </div>
        <div className="a5-dash-cards">
          {SERVICIOS.map((s) => (
            <div key={s.t} className="a5-card" style={{ minHeight: 140 }}>
              <span className="a5-card-ico"><Ico d={s.d} /></span>
              <span className="a5-card-t">{s.t}</span>
              <span className="a5-card-s">{s.s}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Precios · creación */}
      <section id="precios" className="wrap py-10 md:py-14 scroll-mt-24" data-testid="srv-precios">
        <div className="grid justify-items-center gap-3 mb-8">
          <span className="a5-ceja">Precios · pago único</span>
          <h2 className="a5-titulo-seccion">Creación de <span className="roja">páginas web</span></h2>
        </div>
        <div className="a5-pasos">
          {PLANES_WEB.map((pl) => <Plan key={pl.n} {...pl} />)}
        </div>
      </section>

      {/* Precios · soporte */}
      <section className="wrap py-10" data-testid="srv-soporte">
        <div className="grid justify-items-center gap-3 mb-8">
          <span className="a5-ceja">Precios · mensual</span>
          <h2 className="a5-titulo-seccion">Soporte del <span className="roja">servicio</span></h2>
        </div>
        <div className="a5-pasos">
          {PLANES_SOPORTE.map((pl) => <Plan key={pl.n} {...pl} />)}
        </div>
        <p className="small muted text-center mt-4">¿Tu plan no incluye el asistente 24/7? Puedes añadirlo por <span className="num">$30/mes</span>.</p>
      </section>

      {/* Precios · optimización */}
      <section className="wrap py-10" data-testid="srv-opt">
        <div className="grid justify-items-center gap-3 mb-8">
          <span className="a5-ceja">Precios · pago único</span>
          <h2 className="a5-titulo-seccion">Optimización de <span className="roja">tu web</span></h2>
        </div>
        <div className="a5-pasos" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
          {PLANES_OPT.map((pl) => <Plan key={pl.n} {...pl} />)}
        </div>
      </section>

      {/* Flujo */}
      <section id="flujo" className="wrap py-10 md:py-14 scroll-mt-24" data-testid="srv-flujo">
        <div className="grid justify-items-center gap-3 mb-8">
          <span className="a5-ceja">Cómo se crea</span>
          <h2 className="a5-titulo-seccion">Tu web en <span className="roja">5 pasos</span></h2>
        </div>
        <div className="a5-pasos">
          {PASOS.map((p, i) => (
            <div key={p.t} className="a5-paso">
              <span className="a5-paso-num" aria-hidden>{i + 1}</span>
              <span className="a5-paso-ico">
                <Ico d={["M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z", "M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z", "M4 4h16v12H4zM8 20h8", "M12 3a3 3 0 013 3v1a3 3 0 01-6 0V6a3 3 0 013-3zM19 10v2a7 7 0 01-14 0v-2M12 19v3", "M20 6L9 17l-5-5"][i] || ""} />
              </span>
              <div className="d-3">{p.t}</div>
              <p className="small muted">{p.s}</p>
            </div>
          ))}
        </div>
        <div className="a5-respaldan mt-8">
          {ENTREGAS.map(([n, t]) => (
            <span key={n} className="a5-marca-slot" style={{ textTransform: "none", letterSpacing: 0 }}>
              <span style={{ color: "var(--rojo)", fontFamily: "var(--f-display)", fontWeight: 800 }}>{t}</span>&nbsp;· {n}
            </span>
          ))}
        </div>
        <p className="small muted text-center mt-3" style={{ maxWidth: "70ch", marginInline: "auto" }}>Los días cuentan desde que recibimos el anticipo y tu material (logo, textos y fotos). Te confirmamos la fecha exacta antes de empezar.</p>
      </section>

      {/* Asistente 24/7 */}
      <section id="ia" className="wrap py-10 md:py-14 scroll-mt-24" data-testid="srv-ia">
        <div className="panel panel-pad">
          <div className="grid gap-8 md:grid-cols-2 items-start">
            <div className="grid gap-4">
              <span className="a5-ceja" style={{ justifyContent: "flex-start" }}>Asistente 24/7 con voz</span>
              <h2 className="a5-titulo-seccion" style={{ textAlign: "left" }}>Atiende a tus clientes <span className="roja">a toda hora</span></h2>
              <ul className="grid gap-3">
                {IA_VENTAJAS.map((v) => <li key={v} className="flex items-center gap-2 small"><Check />{v}</li>)}
              </ul>
              <div className="flex flex-wrap gap-2">
                <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="btn btn-rojo btn-sm">Quiero el asistente</a>
                <span className="tag">Incluido en el plan Pro</span>
              </div>
            </div>
            <div className="grid gap-3">
              {IA_CANALES.map((c) => (
                <div key={c.t} className="juntos flex gap-3 items-start">
                  <span className="a5-paso-ico" style={{ width: 36, height: 36, flex: "none" }}><Ico d={c.d} /></span>
                  <span className="grid gap-1">
                    <strong className="small">{c.t}</strong>
                    <span className="small muted">{c.s}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Temas de soporte */}
      <section className="wrap py-10" data-testid="srv-temas">
        <div className="grid justify-items-center gap-3 mb-8">
          <span className="a5-ceja">Soporte</span>
          <h2 className="a5-titulo-seccion">En qué te <span className="roja">ayudamos</span></h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TEMAS_SOPORTE.map(([t, s]) => (
            <div key={t} className="kpi">
              <strong className="small">{t}</strong>
              <p className="small muted mt-1">{s}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pagos */}
      <section className="wrap py-10" data-testid="srv-pagos">
        <div className="grid justify-items-center gap-3 mb-8">
          <span className="a5-ceja">Cómo se paga</span>
          <h2 className="a5-titulo-seccion">Pagas como te <span className="roja">quede mejor</span></h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PAGOS.map(([t, d]) => (
            <div key={t} className="kpi">
              <strong className="small">{t}</strong>
              <p className="small muted mt-1">{d}</p>
            </div>
          ))}
        </div>
        <p className="small muted text-center mt-4" style={{ maxWidth: "70ch", marginInline: "auto" }}>
          En los pagos únicos, 50% para empezar y 50% al aprobar el resultado. El soporte y el asistente se pagan cada mes por adelantado, sin permanencia. Los datos de cobro se entregan al contratar.
        </p>
      </section>

      {/* FAQ */}
      <section id="faq" className="wrap py-10 md:py-14 scroll-mt-24" data-testid="srv-faq">
        <div className="grid justify-items-center gap-3 mb-8">
          <span className="a5-ceja">Preguntas frecuentes</span>
          <h2 className="a5-titulo-seccion">Lo que todos <span className="roja">preguntan</span></h2>
        </div>
        <div className="faq" style={{ maxWidth: 760, marginInline: "auto" }}>
          {FAQ.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Contacto final */}
      <section className="wrap py-14 md:py-20" data-testid="srv-final">
        <div className="grid justify-items-center gap-5 text-center">
          <span className="a5-ceja">Hablemos</span>
          <h2 className="a5-titulo-seccion">Empecemos tu <span className="roja">web</span> hoy</h2>
          <p className="muted" style={{ maxWidth: "62ch" }}>Cuéntanos qué necesita tu negocio por WhatsApp y te proponemos el plan que mejor encaja. También puedes hablar con el equipo en Discord.</p>
          <div className="a5-ctas mt-2">
            <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="btn btn-rojo">Pedir mi web por WhatsApp</a>
            <a href={DISCORD_URL} target="_blank" rel="noopener noreferrer" className="btn">Discord de VANTS</a>
          </div>
          <p className="a5-entrar">¿Eres jugador? <Link href="/">Vuelve al circuito</Link></p>
        </div>
      </section>
    </>
  );
}
