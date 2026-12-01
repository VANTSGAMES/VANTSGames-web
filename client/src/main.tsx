import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { instalarRecargaPorVersion } from "./lib/recargaVersion";

// Tras un despliegue nuevo: si se pide un archivo JS antiguo, se recarga una vez la página.
instalarRecargaPorVersion();

// Autorrecuperación: si un Service Worker antiguo interceptó /auth/google/start o /auth/google/callback
// y devolvió index.html en caché, desregistramos el SW obsoleto y recargamos contra el servidor real.
if (typeof window !== "undefined" && window.location.pathname.startsWith("/auth/")) {
  const sw = navigator.serviceWorker;
  if (sw?.getRegistrations) {
    void sw
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister().catch(() => false))))
      .finally(() => {
        window.location.replace(window.location.href);
      });
  } else {
    window.location.replace(window.location.href);
  }
} else {
  if (typeof navigator !== "undefined" && navigator.serviceWorker?.getRegistrations) {
    void navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        for (const r of regs) void r.update().catch(() => {});
      })
      .catch(() => {});
  }

  if (import.meta.env.VITE_ROUTER !== "history" && !window.location.hash) {
    window.location.hash = "#/";
  }

  createRoot(document.getElementById("root")!).render(<App />);
}
