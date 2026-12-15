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

function ArcLightFallback({ color = "#ff0d2e" }: { color?: string }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: `radial-gradient(68% 58% at 50% 8%, ${color}45, transparent 72%), radial-gradient(45% 40% at 85% 30%, rgba(20, 241, 201, 0.12), transparent 65%), #0a0a0b`,
      }}
    />
  );
}

/**
 * Fondo interactivo oficial de Hyperiux Vault (`arc-light`) adaptado a vants.cc:
 * arco fluido sobre #0a0a0b que reacciona al puntero y adapta su color al juego activo.
 */
export function ArcLightFondo({ color = "#ff0d2e" }: { color?: string }) {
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
      <ArcLightBoundary fallback={<ArcLightFallback color={color} />}>
        <ArcLight
          backgroundColor="#0a0a0b"
          color={color}
          saturation={1.25}
          intensity={1.15}
          softness={0.95}
          speed={1.0}
          flow={1.1}
          grain={0.04}
          interactive
          smearStrength={1.3}
          smearRadius={0.14}
          className="h-full w-full"
        />
      </ArcLightBoundary>
      <div
        style={{
          position: "absolute",
          insetInline: 0,
          bottom: 0,
          height: 110,
          background: "linear-gradient(180deg, transparent 0%, #0a0a0b 100%)",
        }}
      />
    </div>
  );
}
