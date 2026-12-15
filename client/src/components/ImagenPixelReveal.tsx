import { Suspense, lazy, type ReactNode } from "react";
import type { ImagePixelRevealDirection } from "@/components/effects/image-pixel-reveal";

const ImagePixelReveal = lazy(() => import("@/components/effects/image-pixel-reveal"));

interface ImagenPixelRevealProps {
  src?: string;
  alt?: string;
  objectPosition?: string;
  className?: string;
  gridSize?: number;
  duration?: number;
  direction?: ImagePixelRevealDirection;
  children?: ReactNode;
}

/**
 * Wrapper lazy de Hyperiux `image-pixel-reveal` (GSAP + ScrollTrigger):
 * muestra la imagen/contenido al instante en fallback mientras carga el chunk,
 * y ejecuta la revelación pixelada al entrar en pantalla.
 */
export function ImagenPixelReveal({
  src,
  alt = "",
  objectPosition = "center 24%",
  className = "",
  gridSize = 22,
  duration = 1.05,
  direction = "down",
  children,
}: ImagenPixelRevealProps) {
  const fallback = (
    <div className={`relative overflow-hidden ${className}`.trim()}>
      {src ? <img src={src} alt={alt} style={{ objectPosition }} className="h-full w-full object-cover" /> : null}
      {children}
    </div>
  );

  return (
    <Suspense fallback={fallback}>
      <ImagePixelReveal
        imageSrc={src}
        alt={alt}
        objectPosition={objectPosition}
        gridSize={gridSize}
        duration={duration}
        direction={direction}
        start="top 98%"
        className={className}
      >
        {children}
      </ImagePixelReveal>
    </Suspense>
  );
}
