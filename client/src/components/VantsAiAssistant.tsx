import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";
import { Bot, Send, ShieldCheck, Sparkles, Trash2, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import {
  askVantsAssistant,
  getSuggestedQuestions,
  type AssistantMessage,
} from "@/lib/vantsAssistant";

const ROUTE_TOKEN_RE = /(\/(?:perfil(?:\/[a-z-]+)?|ranked|equipos|equipo-vants|sala|comunidad|torneos(?:\/[a-z-]+)?|agenda|bracket|ligas|clips|tienda|nube|entrar|registro|membresias|privacidad|terminos))/g;

function renderMessageWithRoutes(text: string, onNavigate: () => void) {
  const parts = text.split(ROUTE_TOKEN_RE);
  return parts.map((part, idx) => {
    if (part.startsWith("/") && ROUTE_TOKEN_RE.test(part)) {
      ROUTE_TOKEN_RE.lastIndex = 0;
      return (
        <Link
          key={idx}
          href={part}
          onClick={onNavigate}
          className="underline font-semibold"
          style={{ color: "#ff5468" }}
        >
          {part}
        </Link>
      );
    }
    ROUTE_TOKEN_RE.lastIndex = 0;
    return <span key={idx}>{part}</span>;
  });
}

const WELCOME_MESSAGE: AssistantMessage = {
  id: "welcome",
  role: "assistant",
  text:
    "¡Hola! Soy VANTS AI. Pregúntame cualquier duda sobre cómo funciona la web, iniciar sesión, vincular FACEIT/Riot/Twitch, torneos, clips, planes o VANTS Cloud.",
  appCheckProtected: true,
};

export function VantsAiAssistant() {
  const [path] = useLocation();
  const { status } = useAuth();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([WELCOME_MESSAGE]);
  const [lastSource, setLastSource] = useState<"firebase_ai_logic" | "cloudflare_gemini" | "guia_local" | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const suggestions = useMemo(() => getSuggestedQuestions(path), [path]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, busy, open]);

  const sendQuestion = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || busy) return;

    const userMsg: AssistantMessage = {
      id: "u-" + Date.now(),
      role: "user",
      text: clean,
    };
    const nextHistory = [...messages.filter((m) => m.id !== "welcome"), userMsg];
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setBusy(true);

    try {
      const res = await askVantsAssistant({
        message: clean,
        history: nextHistory.slice(0, -1),
        currentPath: path || "/",
        isAuthenticated: status === "autenticado",
      });
      setLastSource(res.source);
      setMessages((prev) => [
        ...prev,
        {
          id: "a-" + Date.now(),
          role: "assistant",
          text: res.reply,
          source: res.source,
          appCheckProtected: res.appCheckProtected,
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleReset = () => {
    setMessages([WELCOME_MESSAGE]);
    setLastSource(null);
  };

  const sourceLabel =
    lastSource === "firebase_ai_logic"
      ? "Firebase AI Logic · App Check"
      : lastSource === "cloudflare_gemini"
        ? "VANTS AI · App Check"
        : "Protegido con App Check";

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir asistente IA de VANTS GAMES"
          data-testid="vants-ai-assistant-fab"
          className="fixed bottom-20 right-4 z-[60] inline-flex items-center gap-2 px-4 h-11 chamfer border cursor-pointer transition-transform hover:scale-[1.03]"
          style={{
            background: "var(--grafito-1)",
            borderColor: "var(--rojo)",
            color: "#ffffff",
            boxShadow: "0 12px 32px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 13, 46, 0.25)",
          }}
        >
          <Sparkles size={16} style={{ color: "var(--rojo)" }} aria-hidden="true" />
          <span className="text-xs font-bold uppercase tracking-wider">Ayuda IA</span>
        </button>
      )}

      {open && (
        <aside
          aria-label="Asistente IA de VANTS GAMES"
          data-testid="vants-ai-assistant-panel"
          className="fixed bottom-20 right-4 z-[60] w-[min(390px,calc(100vw-2rem))] max-h-[min(560px,calc(100vh-7rem))] flex flex-col chamfer border overflow-hidden"
          style={{
            background: "var(--grafito-1)",
            borderColor: "var(--linea)",
            boxShadow: "0 24px 64px rgba(0, 0, 0, 0.78), inset 0 2px 0 var(--rojo)",
          }}
        >
          <div
            className="px-4 py-3 border-b flex items-center justify-between gap-2"
            style={{ borderColor: "var(--linea-suave)", background: "var(--grafito-2)" }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="inline-grid place-items-center w-8 h-8 chamfer shrink-0"
                style={{ background: "rgba(255, 13, 46, 0.16)", border: "1px solid rgba(255, 13, 46, 0.45)" }}
              >
                <Bot size={16} style={{ color: "var(--rojo)" }} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-bold tracking-wide text-white leading-tight truncate">
                  VANTS AI · Guía Web
                </div>
                <div className="flex items-center gap-1 text-[11px] muted truncate">
                  <ShieldCheck size={12} style={{ color: "#22c55e" }} aria-hidden="true" />
                  <span>{sourceLabel}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleReset}
                title="Nueva conversación"
                aria-label="Reiniciar conversación"
                className="p-1.5 rounded muted hover:text-white cursor-pointer"
              >
                <Trash2 size={14} />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Cerrar asistente"
                aria-label="Cerrar asistente IA"
                data-testid="vants-ai-assistant-close"
                className="p-1.5 rounded muted hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-3.5 grid gap-3 content-start"
            style={{ minHeight: 220 }}
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className="px-3 py-2.5 text-xs leading-relaxed whitespace-pre-wrap max-w-[88%]"
                  style={
                    m.role === "user"
                      ? {
                          background: "var(--rojo)",
                          color: "#ffffff",
                          borderRadius: "6px 6px 2px 6px",
                        }
                      : {
                          background: "var(--grafito-2)",
                          color: "var(--gris-1)",
                          border: "1px solid var(--linea-suave)",
                          borderRadius: "6px 6px 6px 2px",
                        }
                  }
                >
                  {m.role === "assistant"
                    ? renderMessageWithRoutes(m.text, () => setOpen(false))
                    : m.text}
                </div>
              </div>
            ))}

            {busy && (
              <div className="flex justify-start">
                <div
                  className="px-3 py-2 text-xs muted"
                  style={{
                    background: "var(--grafito-2)",
                    border: "1px solid var(--linea-suave)",
                    borderRadius: 6,
                  }}
                >
                  Pensando respuesta…
                </div>
              </div>
            )}

            {messages.length <= 1 && !busy && (
              <div className="grid gap-1.5 pt-1" data-testid="vants-ai-suggestions">
                <div className="text-[11px] uppercase tracking-wider muted font-semibold">
                  Preguntas rápidas
                </div>
                {suggestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendQuestion(q)}
                    className="text-left text-xs px-2.5 py-2 border transition-colors cursor-pointer hover:text-white"
                    style={{
                      background: "rgba(255, 255, 255, 0.02)",
                      borderColor: "var(--linea-suave)",
                      color: "var(--gris-2)",
                      borderRadius: 4,
                    }}
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="p-2.5 border-t flex items-center gap-2"
            style={{ borderColor: "var(--linea-suave)", background: "var(--grafito-2)" }}
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Escribe tu duda sobre VANTS…"
              maxLength={600}
              disabled={busy}
              data-testid="vants-ai-assistant-input"
              className="input flex-1 text-xs"
              style={{ height: 36 }}
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Enviar pregunta"
              data-testid="vants-ai-assistant-send"
              className="btn btn-rojo inline-flex items-center justify-center shrink-0"
              style={{ height: 36, width: 38, padding: 0 }}
            >
              <Send size={14} />
            </button>
          </form>
        </aside>
      )}
    </>
  );
}

export default VantsAiAssistant;
