import { useApi } from "./useApi";
import { useAuth } from "./auth";

/** Rol del usuario (owner de la organización). Módulo pequeño para que Layout no cargue la página Vants. */
export function useRol() {
  const { status } = useAuth();
  return useApi<{ owner: boolean; nick: string }>(status === "autenticado" ? "/int/rol" : null, { auth: true });
}
