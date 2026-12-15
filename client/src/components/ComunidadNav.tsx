import { Link } from "wouter";
import { Film, Radio, Users } from "lucide-react";

const SECCIONES_COMUNIDAD = [
  { to: "/comunidad", label: "Comunidad", Icon: Users },
  { to: "/en-vivo", label: "En vivo", Icon: Radio },
  { to: "/clips", label: "Clips", Icon: Film },
] as const;

/** Subnavegación compartida entre las vistas nuevas de Comunidad. */
export function ComunidadNav({ actual }: { actual: string }) {
  return (
    <div className="wrap pt-5 pb-1">
      <nav className="v5-subnav" aria-label="Navegación de comunidad" data-testid="comunidad-subnav">
        {SECCIONES_COMUNIDAD.map(({ to, label, Icon }) => {
          const activo = actual === to;
          return (
            <Link
              key={to}
              href={to}
              className={"v5-subnav-link" + (activo ? " on" : "")}
              aria-current={activo ? "page" : undefined}
            >
              <Icon size={14} strokeWidth={2} aria-hidden />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
