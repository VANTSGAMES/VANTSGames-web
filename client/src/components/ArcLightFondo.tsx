import { Component, type ErrorInfo, type ReactNode } from "react";
import ArcLight from "@/components/effects/arc-light";

interface BoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}
interface BoundaryState {
  hasError: boolean;
}

class ArcLightBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };
  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }
  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Fallback CSS silencioso si WebGL2 no está disponible.
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function ArcLightFallback() {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background:
          "radial-gradient(68% 58% at 50% 8%, rgba(255, 13, 46, 0.28), transparent 72%), radial-gradient(45% 40% at 85% 30%, rgba(20, 241, 201, 0.12), transparent 65%), #0a0a0b",
      }}
    />
  );
}

/**
 * Fondo interactivo oficial de Hyperiux Vault (`arc-light`) adaptado a vants.cc:
 * arco fluido en #ff0d2e sobre #0a0a0b que reacciona al puntero como tinta en agua.
 */
export function ArcLightFondo() {
  return (
    <div
      data-testid="home-arclight"
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 0,
        pointerEvents: "none",
        overflow: "hidden",
      }}
    >
      <ArcLightBoundary fallback={<ArcLightFallback />}>
        <ArcLight
          backgroundColor="#0a0a0b"
          color="#ff0d2e"
          saturation={1.15}
          intensity={0.48}
          softness={1.25}
          speed={0.75}
          flow={0.85}
          grain={0.04}
          interactive
          smearStrength={1.0}
          smearRadius={0.12}
          className="h-full w-full"
        />
      </ArcLightBoundary>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 75% 65% at 72% 36%, rgba(10, 10, 11, 0.34) 0%, rgba(10, 10, 11, 0.86) 76%), linear-gradient(180deg, rgba(10, 10, 11, 0.35) 0%, rgba(10, 10, 11, 0.65) 75%, #0a0a0b 100%)",
        }}
      />
    </div>
  );
}
