import { Component, type ErrorInfo, type ReactNode } from "react";
import { esErrorDeVersion, recargarPorVersion } from "@/lib/recargaVersion";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    let message = error?.message || "Error inesperado al mostrar esta sección.";
    try {
      const parsed = JSON.parse(message) as {
        error?: string;
        operationType?: string;
        path?: string | null;
      };
      if (parsed && typeof parsed.error === "string" && parsed.operationType) {
        if (/permission-denied|insufficient permissions/i.test(parsed.error)) {
          message =
            "No tienes permisos suficientes para acceder a este recurso en la nube. Verifica que hayas iniciado sesión con una cuenta de correo verificada.";
        } else {
          message = `No se pudo completar la operación en la nube (${parsed.operationType}): ${parsed.error}`;
        }
      }
    } catch {
      // Non-JSON error message, keep as-is
    }
    return {
      hasError: true,
      message,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Archivo de una versión anterior (tras un despliegue): recargar trae la nueva.
    if (esErrorDeVersion(error?.message) && recargarPorVersion()) return;
    console.error("[VANTS ErrorBoundary]", error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen flex items-center justify-center p-6" style={{ background: "var(--negro)" }}>
        <div className="panel panel-pad chamfer max-w-lg w-full grid gap-4">
          <div className="eyebrow">Recuperación</div>
          <h1 className="d-2">Algo falló en esta vista</h1>
          <p className="small muted">{this.state.message}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              className="btn btn-rojo btn-sm"
              onClick={() => {
                this.setState({ hasError: false, message: "" });
                window.location.hash = "#/";
                window.location.reload();
              }}
            >
              Volver al inicio
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => this.setState({ hasError: false, message: "" })}
            >
              Reintentar vista
            </button>
          </div>
        </div>
      </div>
    );
  }
}
