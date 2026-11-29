import { useCallback, useEffect, useState } from "react";
import { useApi } from "./useApi";
import { useAuth } from "./auth";
import {
  OWNER_ACCOUNT_EMAIL,
  getOwnerPlanPreview,
  resolveMembershipView,
  setOwnerPlanPreview,
  type OwnerPlanMode,
} from "./planes";

export type EstadoMembresia = {
  activo: boolean;
  plan: string | null;
  planes: string[];
  nombre: string | null;
  origen: string | null;
  caduca: string | null;
  periodo: string | null;
  todos: boolean;
};

/**
 * Estado del plan del usuario logueado (`GET /int/membresia`) + rol Owner (`GET /int/rol`).
 * - Cuando hay un plan activo, solo se muestra ese plan y se ocultan los demás.
 * - El Owner tiene acceso total sin tener los planes comerciales y puede probar cualquier plan activo.
 */
export function useMembresia() {
  const { status, user } = useAuth();
  const q = useApi<EstadoMembresia>(status === "autenticado" ? "/int/membresia" : null, { auth: true });
  const rol = useApi<{ owner?: boolean; nick?: string }>(status === "autenticado" ? "/int/rol" : null, { auth: true });

  const [ownerMode, setOwnerModeState] = useState<OwnerPlanMode>(() => getOwnerPlanPreview(user?.sub));

  useEffect(() => {
    setOwnerModeState(getOwnerPlanPreview(user?.sub));
    const onUpdate = () => setOwnerModeState(getOwnerPlanPreview(user?.sub));
    window.addEventListener("vants:plan-preview-updated", onUpdate);
    window.addEventListener("storage", onUpdate);
    return () => {
      window.removeEventListener("vants:plan-preview-updated", onUpdate);
      window.removeEventListener("storage", onUpdate);
    };
  }, [user?.sub]);

  const setOwnerMode = useCallback(
    (next: OwnerPlanMode) => {
      const saved = setOwnerPlanPreview(user?.sub, next);
      setOwnerModeState(saved);
    },
    [user?.sub],
  );

  const isOwner = Boolean(
    status === "autenticado" &&
      (rol.data?.owner ||
        q.data?.origen === "owner" ||
        q.data?.todos ||
        (user?.email && user.email.trim().toLowerCase() === OWNER_ACCOUNT_EMAIL)),
  );

  const view = resolveMembershipView({
    isOwner,
    ownerPreviewMode: ownerMode,
    apiState: q.data,
  });

  return {
    ...q,
    ...view,
    isOwner,
    ownerMode,
    setOwnerMode,
    cargando: status === "cargando" || (status === "autenticado" && q.isLoading && !isOwner),
    sinPlan: !view.hasFullAccess && !!q.data,
  };
}
