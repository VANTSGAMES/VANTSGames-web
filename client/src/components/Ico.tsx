/** Iconos de las láminas de diseño (public/iconos/*.webp). */
export function Ico({ n, className, alt = "" }: { n: string; className?: string; alt?: string }) {
  return <img src={`/iconos/${n}.webp`} alt={alt} aria-hidden={alt ? undefined : true} className={"vi" + (className ? " " + className : "")} draggable={false} loading="lazy" />;
}
