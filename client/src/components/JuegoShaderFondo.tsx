import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from "react";
import { obtenerTemaJuego } from "@/lib/juegoArte";

const JuegoShaderCanvas = lazy(() => import("./JuegoShaderCanvas"));

class JuegoShaderBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

interface JuegoShaderFondoProps {
  /** Slug del juego (`valorant`, `cs2`, `fortnite`, etc.) para adaptar paleta y energía del shader. */
  juego?: string | null;
  /** Opacidad de la capa WebGPU sobre el gradiente CSS fallback. */
  opacity?: number;
  className?: string;
}

/**
 * Fondo reactivo WebGPU (Shaders) adaptado al juego activo:
 * - Siempre mantiene debajo un fondo CSS fallback para navegadores sin WebGPU o `prefers-reduced-motion`.
 * - En móviles estrechos (< 768px) usa solo el fondo CSS liviano para cuidar la GPU y la batería.
 * - `pointer-events-none` para no interceptar clics ni scroll.
 */
export function JuegoShaderFondo({
  juego,
  opacity = 0.72,
  className = "",
}: JuegoShaderFondoProps) {
  const tema = obtenerTemaJuego(juego);
  const [webgpuOk, setWebgpuOk] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof navigator === "undefined") return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    const desktop = window.matchMedia?.("(min-width: 768px)")?.matches ?? true;
    const hasGpu = "gpu" in navigator && Boolean((navigator as Navigator & { gpu?: unknown }).gpu);
    setWebgpuOk(hasGpu && desktop && !reduced);
  }, []);

  return (
    <div
      aria-hidden="true"
      data-testid="juego-shader-fondo"
      data-juego={tema.slug}
      className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${className}`.trim()}
    >
      {/* Fallback CSS siempre presente debajo */}
      <div
        data-testid="juego-shader-fallback"
        className="absolute inset-0 transition-all duration-500"
        style={{ background: tema.fallbackGradient }}
      />

      {/* Canvas WebGPU reactivo por juego */}
      {webgpuOk && !unavailable ? (
        <div className="absolute inset-0" style={{ opacity }}>
          <JuegoShaderBoundary>
            <Suspense fallback={null}>
              <JuegoShaderCanvas
                colorA={tema.shaderColorA}
                colorB={tema.shaderColorB}
                colorC={tema.shaderColorC}
                onUnavailable={() => setUnavailable(true)}
              />
            </Suspense>
          </JuegoShaderBoundary>
        </div>
      ) : null}

      {/* Velo de legibilidad */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(95deg, rgba(10, 10, 12, 0.84) 0%, rgba(10, 10, 12, 0.56) 52%, rgba(10, 10, 12, 0.34) 100%)",
        }}
      />
    </div>
  );
}
