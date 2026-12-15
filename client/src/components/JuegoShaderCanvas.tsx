import { Aurora, FilmGrain, MeshGradient, Shader, Vignette } from "shaders/react";

interface JuegoShaderCanvasProps {
  colorA: string;
  colorB: string;
  colorC: string;
  onUnavailable: () => void;
}

/**
 * Canvas WebGPU (paquete oficial `shaders/react`) tematizado por juego:
 * MeshGradient reactivo al cursor + Aurora suave + grano fino + Vignette.
 * Se monta de forma lazy en un chunk separado y nunca bloquea la carga inicial.
 */
export default function JuegoShaderCanvas({
  colorA,
  colorB,
  colorC,
  onUnavailable,
}: JuegoShaderCanvasProps) {
  return (
    <Shader
      className="h-full w-full"
      disableTelemetry
      onUnavailable={onUnavailable}
    >
      <MeshGradient
        colorA={colorB}
        colorB={colorA}
        colorSpace="oklab"
        count={4}
        smoothness={2.2}
        variation={0.35}
        swirl={{
          type: "mouse",
          axis: "x",
          outputMin: -0.35,
          outputMax: 0.35,
          smoothing: 0.14,
        }}
        drift={0.55}
        speed={0.42}
      />
      <Aurora
        colorA={colorA}
        colorB={colorC}
        colorC={colorB}
        colorSpace="oklab"
        curtainCount={3}
        intensity={58}
        waviness={38}
        rayDensity={18}
        speed={1.1}
        opacity={0.42}
        blendMode="screen"
      />
      <FilmGrain strength={0.11} bias={3} animated />
      <Vignette color="#0a0a0b" radius={0.34} falloff={0.68} intensity={0.94} />
    </Shader>
  );
}
