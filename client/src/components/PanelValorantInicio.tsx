import { Link } from "wouter";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/useApi";
import { useProgresoJuegos } from "@/pages/Juegos";
import { PanelValorant, type InsigniaCatalogItem, type JugadorItem } from "./PanelValorant";
import "./panel-valorant.css";
import "./panel-valorant-inicio.css";

/**
 * Panel VALORANT del Inicio de vants.cc: el mismo panel de VANTS PC con todas sus pestañas
 * (Resumen, Combate, Agentes, Mapas, Armas y Clasificación). Datos reales de vants-integraciones:
 * /int/progreso, /int/jugadores, /int/insignias y /int/insignias/mias. Nunca cifras inventadas.
 */
export function PanelValorantInicio() {
  const { status, user } = useAuth();
  const dentro = status === "autenticado";
  const progreso = useProgresoJuegos();
  const jugadores = useApi<{ jugadores: JugadorItem[] }>("/int/jugadores");
  const catalogo = useApi<{ catalogo: InsigniaCatalogItem[] }>("/int/insignias");
  const mias = useApi<{ pid?: string; conseguidas?: string[] }>(dentro ? "/int/insignias/mias" : null, { auth: true });

  const v = progreso.data?.valorant ?? null;
  const lista = jugadores.data?.jugadores || [];
  const misInsignias = mias.data?.conseguidas || [];
  const miNick = lista.find((j) => j.pid === mias.data?.pid)?.nick || user?.nickname || "";
  const conectado = v?.fuente === "riot";

  return (
    <div className="vx-inicio" data-testid="inicio-valorant">
      {!progreso.isLoading && !conectado && (
        <div className="vx vx-card vx-conectar">
          <div>
            <strong>Conecta tu cuenta de Riot</strong>
            <p>Tus partidas, agentes, mapas y rango de VALORANT aparecerán aquí. Es opcional y puedes desconectarla cuando quieras.</p>
          </div>
          <Link href="/riot" className="btn btn-rojo" data-testid="inicio-conectar-riot">Conectar con Riot</Link>
        </div>
      )}
      <PanelValorant
        v={v}
        cargando={progreso.isLoading}
        propio
        jugadores={lista}
        miNick={miNick}
        insignias={misInsignias.length}
        insigniasCat={catalogo.data?.catalogo || []}
        misInsignias={misInsignias}
      />
    </div>
  );
}
