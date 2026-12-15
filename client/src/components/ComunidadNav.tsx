import { Link } from "wouter";
import { MessageSquare, Radio, Sparkles, UserCheck, Users, Vote } from "lucide-react";

const SECCIONES_COMUNIDAD = [
  { to: "/comunidad", label: "Hub y directos", Icon: Radio },
  { to: "/en-vivo", label: "En vivo", Icon: Radio },
  { to: "/comunidad/lfg", label: "Buscar equipo", Icon: Users },
  { to: "/comunidad/foro", label: "Foro", Icon: MessageSquare },
  { to: "/comunidad/misiones", label: "Misiones", Icon: Sparkles },
  { to: "/comunidad/votaciones", label: "Votaciones", Icon: Vote },
  { to: "/sala", label: "Miembros", Icon: UserCheck },
] as const;

/** Subnavegación compartida entre todas las páginas de Comunidad. */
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
