/**
 * Efectos de movimiento traídos de la web en Astro (astro/src/scripts/movimiento.ts):
 * aparición al hacer scroll, inclinación 3D de tarjetas y luz que sigue al cursor.
 * Se aplica solo a lo que se pinta en <main>, también a lo que React monta después,
 * y respeta prefers-reduced-motion.
 */
const APARECE = [
  "#contenido section",
  "#contenido [data-aparece]",
  "#contenido .a5-cat > li",
  "#contenido .a5-dash-cards > *",
  "#contenido .card",
].join(",");
const INCLINA = ".a5-cat-enlace, .a5-card, .a5-mascota, [data-inclina]";
const FOCO = ".a5-hero, [data-foco]";

const hechos = new WeakSet<Element>();
const reducido = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const sinHover = () => window.matchMedia("(hover: none)").matches;

let io: IntersectionObserver | null = null;
function observador() {
  if (!io) {
    io = new IntersectionObserver((entradas) => {
      for (const e of entradas) if (e.isIntersecting) { e.target.classList.add("mv-visible"); io!.unobserve(e.target); }
    }, { rootMargin: "0px 0px -8% 0px" });
  }
  return io;
}

function apariciones(raiz: ParentNode) {
  const alto = window.innerHeight;
  raiz.querySelectorAll<HTMLElement>(APARECE).forEach((el) => {
    if (hechos.has(el)) return;
    hechos.add(el);
    // Lo que ya se ve al cargar no se esconde (evita parpadeos); solo aparece lo de más abajo.
    if (el.getBoundingClientRect().top < alto * 0.92) return;
    const hermanos = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
    if (el.matches("li, .a5-dash-cards > *")) el.style.setProperty("--retraso", `${Math.min(hermanos, 6) * 70}ms`);
    el.classList.add("mv-aparece");
    observador().observe(el);
  });
}

function inclinaciones(raiz: ParentNode) {
  if (sinHover()) return;
  raiz.querySelectorAll<HTMLElement>(INCLINA).forEach((el) => {
    if (hechos.has(el)) return;
    hechos.add(el);
    el.classList.add("mv-inclina");
    el.addEventListener("pointermove", (ev) => {
      const r = el.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width - 0.5;
      const y = (ev.clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(900px) rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 9).toFixed(2)}deg)`;
    });
    el.addEventListener("pointerleave", () => { el.style.transform = ""; });
  });
}

function focos(raiz: ParentNode) {
  raiz.querySelectorAll<HTMLElement>(FOCO).forEach((el) => {
    if (hechos.has(el)) return;
    hechos.add(el);
    el.classList.add("mv-foco");
    el.addEventListener("pointermove", (ev) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${ev.clientX - r.left}px`);
      el.style.setProperty("--my", `${ev.clientY - r.top}px`);
    });
  });
}

/** Arranca los efectos sobre <main> y los mantiene al día. Devuelve la función de limpieza. */
export function iniciarMovimiento(): () => void {
  if (typeof window === "undefined" || reducido() || !("IntersectionObserver" in window)) return () => {};
  const main = document.getElementById("contenido");
  if (!main) return () => {};
  const aplicar = () => { apariciones(main); inclinaciones(main); focos(main); };
  aplicar();
  let pendiente = 0;
  const mo = new MutationObserver(() => {
    if (pendiente) return;
    pendiente = requestAnimationFrame(() => { pendiente = 0; aplicar(); });
  });
  mo.observe(main, { childList: true, subtree: true });
  return () => { mo.disconnect(); cancelAnimationFrame(pendiente); };
}

/**
 * Transición entre páginas al estilo de las View Transitions de Astro: el contenido nuevo
 * entra con un fundido corto y sube unos píxeles. Solo opacidad y transform (sin reflujo),
 * y nada si el usuario pidió menos movimiento.
 */
export function transicionPagina(): void {
  if (typeof window === "undefined" || reducido()) return;
  const main = document.getElementById("contenido");
  if (!main || typeof main.animate !== "function") return;
  main.animate(
    [
      { opacity: 0, transform: "translateY(10px)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: 320, easing: "cubic-bezier(.2,.7,.2,1)" },
  );
}
