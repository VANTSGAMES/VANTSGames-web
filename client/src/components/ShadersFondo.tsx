import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from "react";

const ShadersFondoCanvas = lazy(() => import("./ShadersFondoCanvas"));

class ShaderErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * Fondo reactivo oscuro en `#0a0a0b` y `#ff0d2e` con grano fino:
 * - Siempre mantiene un fallback CSS sólido/gradiente debajo para navegadores sin WebGPU.
 * - Solo monta el canvas WebGPU (`shaders/react`) si el navegador soporta `navigator.gpu` y no pide reduced-motion.
 * - `pointer-events-none` y capa fija `z-0` detrás del contenido.
 */
export function ShadersFondo() {
  const [webgpuOk, setWebgpuOk] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof navigator === "undefined") return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    const hasGpu = "gpu" in navigator && Boolean((navigator as Navigator & { gpu?: unknown }).gpu);
    setWebgpuOk(hasGpu && !reduced);
  }, []);

  return (
    <div
      aria-hidden="true"
      data-testid="shaders-fondo"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Fallback CSS permanente (visible siempre si WebGPU no está disponible o mientras carga) */}
      <div
        data-testid="shaders-fondo-fallback"
        className="absolute inset-0"
        style={{
          backgroundColor: "#0a0a0b",
          backgroundImage:
            "radial-gradient(62% 52% at 82% 14%, rgba(255, 13, 46, 0.16), transparent 68%), radial-gradient(50% 48% at 16% 86%, rgba(255, 13, 46, 0.1), transparent 72%), linear-gradient(180deg, #0a0a0b 0%, #0d0e13 55%, #0a0a0b 100%)",
        }}
      />

      {/* Canvas WebGPU reactivo (Shaders) */}
      {webgpuOk && !unavailable ? (
        <div className="absolute inset-0 opacity-75">
          <ShaderErrorBoundary>
            <Suspense fallback={null}>
              <ShadersFondoCanvas onUnavailable={() => setUnavailable(true)} />
            </Suspense>
          </ShaderErrorBoundary>
        </div>
      ) : null}

      {/* Velo oscuro suave para garantizar contraste de tarjetas y tipografía */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 35%, rgba(10, 10, 11, 0.25) 0%, rgba(10, 10, 11, 0.72) 100%)",
        }}
      />
    </div>
  );
}
