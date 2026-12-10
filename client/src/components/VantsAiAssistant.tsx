import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";
import {
  ChevronRight,
  Clapperboard,
  Cloud,
  Minus,
  Send,
  Sparkles,
  Trash2,
  Trophy,
  User,
  X,
  Zap,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { pub } from "@/lib/api";
import { VANTS_LOGO_PNG } from "@/components/ui-vants";
import {
  askVantsAssistant,
  getSuggestedQuestions,
  type AssistantMessage,
} from "@/lib/vantsAssistant";
import { EVENTO_IA } from "@/lib/panel";

const ROUTE_TOKEN_RE = /(\/(?:perfil(?:\/[a-z-]+)?|ranked|equipos|equipo-vants|sala|comunidad|torneos(?:\/[a-z-]+)?|agenda|bracket|ligas|clips|tienda|nube|entrar|registro|membresias|privacidad|terminos|eula))/g;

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
    if (part.includes("VANTS AI")) {
      const chunks = part.split(/(VANTS AI)/g);
      return (
        <span key={idx}>
          {chunks.map((c, ci) =>
            c === "VANTS AI" ? (
              <strong key={ci} style={{ color: "#ff2946" }}>
                VANTS AI
              </strong>
            ) : (
              <span key={ci}>{c}</span>
            ),
          )}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function SuggestionIcon({ text, index }: { text: string; index: number }) {
  const low = text.toLowerCase();
  if (low.includes("vinc") || low.includes("cuenta") || low.includes("faceit") || low.includes("riot") || low.includes("sesión")) {
    return <User size={15} style={{ color: "#ff2946" }} aria-hidden="true" />;
  }
  if (low.includes("torneo") || low.includes("bracket") || low.includes("rank")) {
    return <Trophy size={15} style={{ color: "#ff2946" }} aria-hidden="true" />;
  }
  if (low.includes("clip") || low.includes("insignia")) {
    return <Clapperboard size={15} style={{ color: "#ff2946" }} aria-hidden="true" />;
  }
  if (low.includes("cloud") || low.includes("nube") || low.includes("perfil")) {
    return <Cloud size={15} style={{ color: "#ff2946" }} aria-hidden="true" />;
  }
  const icons = [User, Trophy, Clapperboard, Cloud];
  const Icon = icons[index % icons.length];
  return <Icon size={15} style={{ color: "#ff2946" }} aria-hidden="true" />;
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

  // El panel de la portada (y cualquier botón) abre el asistente con `abrirAsistente(pregunta?)`.
  const enviarRef = useRef(sendQuestion);
  enviarRef.current = sendQuestion;
  useEffect(() => {
    const abrir = (e: Event) => {
      setOpen(true);
      const pregunta = (e as CustomEvent<{ pregunta?: string }>).detail?.pregunta;
      if (pregunta) void enviarRef.current(pregunta);
    };
    window.addEventListener(EVENTO_IA, abrir);
    return () => window.removeEventListener(EVENTO_IA, abrir);
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleReset = () => {
    setMessages([WELCOME_MESSAGE]);
    setLastSource(null);
  };

  const subtitleLabel =
    lastSource === "firebase_ai_logic"
      ? "Tu asistente inteligente · Firebase AI"
      : lastSource === "cloudflare_gemini"
        ? "Tu asistente inteligente · VANTS AI"
        : "Tu asistente inteligente";

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir asistente IA de VANTS GAMES"
          data-testid="vants-ai-assistant-fab"
          className="v5-ai-fab"
        >
          <span className="v5-ai-fab-orb" aria-hidden="true">
            <img src={pub(VANTS_LOGO_PNG)} alt="" width={26} height={26} />
          </span>
          <span className="v5-ai-fab-pill">AYUDA IA</span>
        </button>
      )}

      {open && (
        <aside
          aria-label="Asistente IA de VANTS GAMES"
          data-testid="vants-ai-assistant-panel"
          className="v5-ai-panel"
        >
          {/* HEADER */}
          <div className="v5-ai-head">
            <div className="flex items-center gap-3 min-w-0">
              <span className="v5-ai-head-orb" aria-hidden="true">
                <img src={pub(VANTS_LOGO_PNG)} alt="" width={22} height={22} />
              </span>
              <span className="v5-ai-head-sep" aria-hidden="true" />
              <div className="min-w-0">
                <div className="v5-ai-head-title">
                  VANTS <span style={{ color: "#ff2142" }}>AI</span>
                </div>
                <div className="text-[11px] muted truncate">{subtitleLabel}</div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 1 && (
                <button
                  type="button"
                  onClick={handleReset}
                  title="Nueva conversación"
                  aria-label="Reiniciar conversación"
                  className="v5-ai-icon-btn"
                >
                  <Trash2 size={14} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Minimizar asistente"
                aria-label="Minimizar asistente IA"
                className="v5-ai-icon-btn"
              >
                <Minus size={16} />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Cerrar asistente"
                aria-label="Cerrar asistente IA"
                data-testid="vants-ai-assistant-close"
                className="v5-ai-icon-btn"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* CONVERSACIÓN */}
          <div ref={scrollRef} className="v5-ai-body">
            {messages.map((m) => (
              <div
                key={m.id}
                className={m.role === "user" ? "flex justify-end" : "flex items-start gap-2.5 justify-start"}
              >
                {m.role === "assistant" && (
                  <span className="v5-ai-msg-orb" aria-hidden="true">
                    <img src={pub(VANTS_LOGO_PNG)} alt="" width={16} height={16} />
                  </span>
                )}
                <div className={m.role === "user" ? "v5-ai-bubble-user" : "v5-ai-bubble-bot"}>
                  {m.role === "assistant"
                    ? renderMessageWithRoutes(m.text, () => setOpen(false))
                    : m.text}
                </div>
              </div>
            ))}

            {busy && (
              <div className="flex items-start gap-2.5 justify-start">
                <span className="v5-ai-msg-orb" aria-hidden="true">
                  <img src={pub(VANTS_LOGO_PNG)} alt="" width={16} height={16} />
                </span>
                <div className="v5-ai-bubble-bot muted">Pensando respuesta…</div>
              </div>
            )}

            {messages.length <= 1 && !busy && (
              <div className="grid gap-2 pt-2 min-w-0" style={{ gridTemplateColumns: "minmax(0, 1fr)" }} data-testid="vants-ai-suggestions">
                <div className="v5-ai-sugg-head">
                  <Zap size={13} fill="#ff2142" color="#ff2142" aria-hidden="true" />
                  <span>PREGUNTAS RÁPIDAS</span>
                  <span className="v5-ai-sugg-line" aria-hidden="true" />
                </div>
                {suggestions.map((q, idx) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendQuestion(q)}
                    className="v5-ai-sugg-pill"
                  >
                    <span className="shrink-0">
                      <SuggestionIcon text={q} index={idx} />
                    </span>
                    <span className="flex-1 text-left truncate">{q}</span>
                    <ChevronRight size={14} className="shrink-0 opacity-60" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* INPUT INFERIOR */}
          <form onSubmit={handleSubmit} className="v5-ai-foot">
            <div className="v5-ai-input-pill">
              <Sparkles size={14} style={{ color: "#ff2142" }} className="shrink-0" aria-hidden="true" />
              <span className="v5-ai-input-sep" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Escribe tu duda sobre VANTS..."
                maxLength={600}
                disabled={busy}
                data-testid="vants-ai-assistant-input"
                className="v5-ai-input"
              />
            </div>
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Enviar pregunta"
              data-testid="vants-ai-assistant-send"
              className="v5-ai-send-btn"
            >
              <Send size={15} />
            </button>
          </form>
        </aside>
      )}
    </>
  );
}

export default VantsAiAssistant;
