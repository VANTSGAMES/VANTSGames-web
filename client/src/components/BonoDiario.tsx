import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { claveBonoLocal } from "@/lib/creditos";
import { useFeedback } from "./FeedbackProvider";

/** Clave de caché del resumen de créditos (compartida con Creditos.tsx). */
export const CLAVE_CREDITOS: [string, boolean] = ["/int/creditos", true];

/** Bono diario automático al iniciar sesión. Separado de Creditos.tsx para no cargar el panel en cada página. */
export function BonoDiarioAuto() {
  const { status, user } = useAuth();
  const { toast } = useFeedback();
  const qc = useQueryClient();
  useEffect(() => {
    if (status !== "autenticado") return;
    const clave = claveBonoLocal(user?.sub);
    try { if (localStorage.getItem(clave)) return; } catch { /* sin almacenamiento: se pregunta al servidor */ }
    let vivo = true;
    api<{ concedido: boolean; abonado?: number; racha?: number; saldo: number }>("/int/creditos/bono", { method: "POST", auth: true, body: {} })
      .then((r) => {
        try { localStorage.setItem(clave, "1"); } catch { /* opcional */ }
        if (!vivo) return;
        qc.invalidateQueries({ queryKey: CLAVE_CREDITOS });
        if (r.concedido) {
          toast({ kind: "ok", title: `+${r.abonado ?? 0} créditos · bono diario`, description: (r.racha ?? 1) > 1 ? `Racha de ${r.racha} días. Saldo: ${r.saldo}.` : `Saldo: ${r.saldo}. Vuelve mañana para empezar una racha.` });
        }
      })
      .catch(() => { /* sin migración o sin red: se reintenta en la próxima carga */ });
    return () => { vivo = false; };
  }, [status, user?.sub, toast, qc]);
  return null;
}

