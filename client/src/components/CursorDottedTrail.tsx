import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from "react";

const DottedTrail = lazy(() => import("@/components/effects/dotted-trail"));

class TrailErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * Cursor animado global (Hyperiux `dotted-trail`) en acento VANTS `#ff0d2e`:
 * - Solo activo en desktop con puntero fino (mouse), desactivado en móviles/táctil y reduced-motion.
 * - `pointer-events-none` para no bloquear nunca ningún clic ni interacción.
 * - `mix-blend-screen` + fondo negro `#000000` para que solo brille la estela carmesí sutil.
 */
export function CursorDottedTrail() {
  const [activo, setActivo] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mqDesktop = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 768px)");
    const mqMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const sync = () => {
      setActivo(mqDesktop.matches && !mqMotion.matches);
    };
    sync();

    mqDesktop.addEventListener("change", sync);
    mqMotion.addEventListener("change", sync);
    return () => {
      mqDesktop.removeEventListener("change", sync);
      mqMotion.removeEventListener("change", sync);
    };
  }, []);

  if (!activo) return null;

  return (
    <TrailErrorBoundary>
      <div
        aria-hidden="true"
        data-testid="cursor-dotted-trail"
        className="pointer-events-none fixed inset-0 z-[45] hidden md:block overflow-hidden"
        style={{
          mixBlendMode: "screen",
          opacity: 0.34,
        }}
      >
        <Suspense fallback={null}>
          <DottedTrail
            colorA="#ff0d2e"
            colorB="#7d0618"
            backgroundColor="#000000"
            dotColor="#000000"
            activeDotColor="#ff5468"
            dotSpacing={32}
            dotRadius={1.3}
            headRadius={54}
            glowRadius={190}
            followSpeed={0.22}
            trailLength={16}
            fadeOnIdle
            idleDelay={120}
            idleFade={900}
            className="pointer-events-none !h-full !w-full"
          />
        </Suspense>
      </div>
    </TrailErrorBoundary>
  );
}
