import { useState } from "react";
import { getCountryInfo, getFlagImageUrl } from "@/lib/playerProfileMeta";

interface BanderaPaisProps {
  code: string | null | undefined;
  size?: number;
  showName?: boolean;
  className?: string;
}

/**
 * Renderiza la bandera del país del jugador en alta nitidez (PNG + fallback accesible)
 * para que se vea correctamente en Windows, macOS, Linux y móviles.
 */
export function BanderaPais({
  code,
  size = 24,
  showName = false,
  className = "",
}: BanderaPaisProps) {
  const [imgError, setImgError] = useState(false);
  const info = getCountryInfo(code);
  if (!info) return null;

  const height = Math.round(size * 0.72);
  const src1x = getFlagImageUrl(info.code, 40);
  const src2x = getFlagImageUrl(info.code, 48);

  return (
    <span
      className={`inline-flex items-center gap-1.5 align-middle ${className}`.trim()}
      title={info.name}
      data-testid={"bandera-pais-" + info.code}
    >
      {!imgError ? (
        <img
          src={src1x}
          srcSet={`${src2x} 2x`}
          alt={`Bandera de ${info.name}`}
          width={size}
          height={height}
          loading="lazy"
          onError={() => setImgError(true)}
          className="inline-block object-cover shrink-0"
          style={{
            width: size,
            height,
            borderRadius: 2,
            border: "1px solid rgba(255,255,255,0.18)",
          }}
        />
      ) : (
        <span
          aria-label={`Bandera de ${info.name}`}
          className="inline-flex items-center justify-center num text-[11px] font-bold px-1.5 py-0.5"
          style={{
            background: "var(--grafito-2)",
            border: "1px solid var(--linea-suave)",
            color: "var(--gris-1)",
          }}
        >
          {info.code}
        </span>
      )}
      {showName && <span className="small muted">{info.name}</span>}
    </span>
  );
}
