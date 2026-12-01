import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  lazy,
  Suspense,
} from "react";

/** El diálogo (Radix, ~90 KB) solo se descarga la primera vez que se pide una confirmación. */
const ConfirmDialog = lazy(() => import("./ConfirmDialog"));

export interface ConfirmOptions {
  title: string;
  description: string;
  details?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

export interface ToastItem {
  id: number;
  kind: "ok" | "error" | "info";
  title: string;
  description?: string;
}

interface FeedbackCtx {
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
  toast: (t: Omit<ToastItem, "id">) => void;
}

const Ctx = createContext<FeedbackCtx | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const confirm = useCallback((opts: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      if (resolverRef.current) {
        resolverRef.current(false);
      }
      resolverRef.current = resolve;
      setDialog(opts);
    });
  }, []);

  const settle = useCallback((value: boolean) => {
    const fn = resolverRef.current;
    resolverRef.current = null;
    setDialog(null);
    if (fn) fn(value);
  }, []);

  const toast = useCallback((t: Omit<ToastItem, "id">) => {
    const id = nextId.current++;
    setToasts((prev) => [...prev.slice(-3), { ...t, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 5200);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const value = useMemo(() => ({ confirm, toast }), [confirm, toast]);

  return (
    <Ctx.Provider value={value}>
      {children}

      {dialog && (
        <Suspense fallback={null}>
          <ConfirmDialog dialog={dialog} settle={settle} />
        </Suspense>
      )}

      {toasts.length > 0 && (
        <div
          className="fixed bottom-4 right-4 z-[85] grid gap-2 w-[min(92vw,360px)]"
          aria-live="polite"
          data-testid="toast-region"
        >
          {toasts.map((t) => {
            const accent =
              t.kind === "ok"
                ? "var(--ok)"
                : t.kind === "error"
                  ? "var(--rojo)"
                  : "var(--gris-1)";
            return (
              <div
                key={t.id}
                role={t.kind === "error" ? "alert" : "status"}
                className="panel p-3.5 flex items-start gap-3 reveal"
                style={{
                  background: "var(--grafito-1)",
                  borderColor: "var(--linea)",
                  borderLeft: `3px solid ${accent}`,
                }}
              >
                <div className="min-w-0 grow">
                  <div className="font-semibold small" style={{ color: "var(--blanco)" }}>
                    {t.title}
                  </div>
                  {t.description && (
                    <p className="text-xs muted mt-0.5 break-words">{t.description}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  className="text-xs muted hover:text-white px-1"
                  aria-label="Cerrar aviso"
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>
      )}
    </Ctx.Provider>
  );
}

export function useFeedback(): FeedbackCtx {
  const ctx = useContext(Ctx);
  if (!ctx) {
    throw new Error("useFeedback debe usarse dentro de FeedbackProvider.");
  }
  return ctx;
}
