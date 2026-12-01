import { useMemo } from "react";
import { DEF_V1, canvasEmblema } from "@/lib/emblemaV1";

/** Emblema 2D del rango (mismo diseño que el 3D), dibujado en canvas. */
export function EmblemaRango({ code, size = 56, bloqueado = false }: { code: string; size?: number; bloqueado?: boolean }) {
  const src = useMemo(() => {
    const d = DEF_V1[code];
    if (!d || typeof document === "undefined") return null;
    try { return canvasEmblema(d, size * 2, { bloqueada: bloqueado }).toDataURL("image/png"); } catch { return null; }
  }, [code, size, bloqueado]);
  return src
    ? <img src={src} width={size} height={size} alt="" style={{ width: size, height: size, filter: bloqueado ? "none" : "drop-shadow(0 6px 14px rgba(0,0,0,.6))" }} draggable={false} />
    : <span style={{ width: size, height: size, display: "inline-block" }} />;
}

