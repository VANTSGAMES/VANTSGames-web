import * as AlertDialog from "@radix-ui/react-alert-dialog";
import type { ConfirmOptions } from "./FeedbackProvider";

/** Diálogo de confirmación de FeedbackProvider (carga diferida). */
export default function ConfirmDialog({ dialog, settle }: { dialog: ConfirmOptions; settle: (v: boolean) => void }) {
  return (
    <AlertDialog.Root open={!!dialog} onOpenChange={(open) => { if (!open) settle(false); }}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay
          className="fixed inset-0 z-[90]"
          style={{ background: "rgba(5, 5, 7, 0.78)" }}
        />
        <AlertDialog.Content
          className="fixed left-1/2 top-1/2 z-[100] w-[min(92vw,480px)] -translate-x-1/2 -translate-y-1/2 panel panel-pad chamfer grid gap-4"
          style={{
            background: "var(--grafito-1)",
            border: "1px solid var(--linea)",
            boxShadow: "inset 0 2px 0 var(--rojo), 0 24px 64px rgba(0, 0, 0, 0.7)",
          }}
          data-testid="confirm-dialog"
        >
          <div className="eyebrow">{dialog?.danger ? "Confirmar acción" : "Confirmación"}</div>
          <AlertDialog.Title className="d-2" style={{ color: "var(--blanco)" }}>
            {dialog?.title}
          </AlertDialog.Title>
          <AlertDialog.Description className="small muted" style={{ lineHeight: 1.6 }}>
            {dialog?.description}
          </AlertDialog.Description>
          {dialog?.details && dialog.details.length > 0 && (
            <ul
              className="grid gap-1.5 p-3 small"
              style={{
                background: "var(--negro)",
                border: "1px solid var(--linea-suave)",
                color: "var(--gris-1)",
              }}
            >
              {dialog.details.map((line, i) => (
                <li key={i} className="flex gap-2">
                  <span style={{ color: "var(--rojo)" }} aria-hidden>▸</span>
                  <span className="break-words">{line}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <AlertDialog.Cancel asChild>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => settle(false)}
                data-testid="confirm-cancel"
              >
                {dialog?.cancelLabel || "Cancelar"}
              </button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <button
                type="button"
                className={"btn btn-sm " + (dialog?.danger !== false ? "btn-rojo" : "")}
                onClick={() => settle(true)}
                data-testid="confirm-accept"
              >
                {dialog?.confirmLabel || "Confirmar"}
              </button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
