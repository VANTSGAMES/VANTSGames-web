import { FilmGrain, Plasma, Shader, Vignette } from "shaders/react";

interface ShadersFondoCanvasProps {
  onUnavailable: () => void;
}

/**
 * Fondo reactivo WebGPU (paquete `shaders`) en paleta VANTS (`#0a0a0b` + `#ff0d2e` + grano fino).
 * Reacciona sutilmente al puntero y se aisla en un chunk lazy para no cargar el bundle inicial.
 */
export default function ShadersFondoCanvas({ onUnavailable }: ShadersFondoCanvasProps) {
  return (
    <Shader
      className="h-full w-full"
      disableTelemetry
      onUnavailable={onUnavailable}
    >
      <Plasma
        colorA="#ff0d2e"
        colorB="#0a0a0b"
        colorSpace="oklab"
        density={1.65}
        speed={0.36}
        intensity={{ type: "mouse", axis: "x", outputMin: 0.72, outputMax: 1.05, smoothing: 0.1 }}
        warp={0.38}
        contrast={1.2}
        balance={16}
      />
      <FilmGrain strength={0.14} bias={3} animated />
      <Vignette color="#0a0a0b" radius={0.36} falloff={0.68} intensity={0.96} />
    </Shader>
  );
}
