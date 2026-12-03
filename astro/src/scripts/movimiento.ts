/**
 * Animaciones de la web: aparición al hacer scroll, contadores, inclinación 3D y luz que sigue
 * al cursor. Se reinicia en cada navegación de Astro (astro:page-load) y respeta
 * prefers-reduced-motion.
 */
const reducido = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function apariciones() {
  const els = document.querySelectorAll<HTMLElement>("[data-aparece]:not(.visible)");
  if (reducido() || !("IntersectionObserver" in window)) return els.forEach((e) => e.classList.add("visible"));
  const io = new IntersectionObserver((entradas) => {
    for (const e of entradas) if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target); }
  }, { rootMargin: "0px 0px -8% 0px" });
  els.forEach((e) => io.observe(e));
}

function contadores() {
  document.querySelectorAll<HTMLElement>("[data-cuenta]").forEach((el) => {
    const fin = Number(el.dataset.cuenta || 0);
    if (reducido() || !fin) { el.textContent = fin.toLocaleString("es"); return; }
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const paso = (t: number) => {
        const p = Math.min(1, (t - t0) / 1400);
        el.textContent = Math.round(fin * (1 - Math.pow(1 - p, 3))).toLocaleString("es");
        if (p < 1) requestAnimationFrame(paso);
      };
      requestAnimationFrame(paso);
    });
    io.observe(el);
  });
}

function inclinaciones() {
  if (reducido() || matchMedia("(hover: none)").matches) return;
  document.querySelectorAll<HTMLElement>("[data-inclina]").forEach((el) => {
    el.addEventListener("pointermove", (ev) => {
      const r = el.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width - 0.5;
      const y = (ev.clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(900px) rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 9).toFixed(2)}deg)`;
    });
    el.addEventListener("pointerleave", () => { el.style.transform = ""; });
  });
}

function focos() {
  if (reducido()) return;
  document.querySelectorAll<HTMLElement>(".foco").forEach((el) => {
    el.addEventListener("pointermove", (ev) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${ev.clientX - r.left}px`);
      el.style.setProperty("--my", `${ev.clientY - r.top}px`);
    });
  });
}

document.addEventListener("astro:page-load", () => { apariciones(); contadores(); inclinaciones(); focos(); });
