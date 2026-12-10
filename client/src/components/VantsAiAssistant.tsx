import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";
import { Minus, SendHorizontal, Trash2, Trophy, Users, X, Zap, type LucideProps } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { pub } from "@/lib/api";
import { VANTS_LOGO_PNG } from "@/components/ui-vants";
import { askVantsAssistant, type AssistantMessage } from "@/lib/vantsAssistant";
import { EVENTO_IA } from "@/lib/panel";

const ROUTE_TOKEN_RE = /(\/(?:perfil(?:\/[a-z-]+)?|ranked|equipos|equipo-vants|sala|comunidad|torneos(?:\/[a-z-]+)?|agenda|bracket|ligas|clips|tienda|nube|entrar|registro|membresias|privacidad|terminos|eula))/g;

/** Quita el formato Markdown simple de las respuestas: `código` sin comillas y **negrita** real. */
function renderMessageWithRoutes(text: string, onNavigate: () => void) {
  const limpio = text.replace(/`([^`\n]+)`/g, "$1");
  return limpio.split(/\*\*([^*\n]+)\*\*/g).map((trozo, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="text-white">
        {renderRoutes(trozo, onNavigate)}
      </strong>
    ) : (
      <span key={i}>{renderRoutes(trozo, onNavigate)}</span>
    ),
  );
}

function renderRoutes(text: string, onNavigate: () => void) {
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

/** Barras sólidas (estadísticas), como en el diseño. */
function IconoBarras({ size = 17 }: LucideProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="3" y="11" width="4.5" height="10" rx="1" />
      <rect x="9.75" y="4" width="4.5" height="17" rx="1" />
      <rect x="16.5" y="8" width="4.5" height="13" rx="1" />
    </svg>
  );
}

/** Círculo rojo con «?» blanco (ayuda), como en el diseño. */
function IconoAyuda({ size = 17 }: LucideProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="currentColor" />
      <path d="M9.2 9.3a2.9 2.9 0 0 1 5.6 1c0 1.9-2.8 2.4-2.8 4" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="12" cy="18" r="1.3" fill="#fff" />
    </svg>
  );
}

const IconoTrofeo = (p: LucideProps) => <Trophy {...p} fill="currentColor" />;
const IconoGente = (p: LucideProps) => <Users {...p} fill="currentColor" />;

/** Sugerencias rápidas del diseño «VANTS AI» (Google Flow). */
const SUGERENCIAS = [
  { texto: "Crear torneo", pregunta: "¿Cómo creo un torneo en VANTS?", Icono: IconoTrofeo },
  { texto: "Analizar estadísticas", pregunta: "¿Cómo analizo mis estadísticas y mi rango?", Icono: IconoBarras },
  { texto: "Gestionar comunidad", pregunta: "¿Cómo gestiono mi equipo y mi comunidad?", Icono: IconoGente },
  { texto: "Ayuda", pregunta: "Necesito ayuda con VANTS", Icono: IconoAyuda },
] as const;

const ROBOT = "img/vants-ai-robot.webp";
const LOGO_AI = "img/vants-ai-logo.webp";

const WELCOME_MESSAGE: AssistantMessage = {
  id: "welcome",
  role: "assistant",
  text:
    "¡Hola! Soy VANTS AI. Pregúntame cualquier duda sobre cómo funciona la web, iniciar sesión, vincular FACEIT/Riot/Twitch, torneos, clips, planes o VANTS Cloud.",
  appCheckProtected: true,
};

export function VantsAiAssistant() {
  const [path] = useLocation();
  const { status, user } = useAuth();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([WELCOME_MESSAGE]);
  const [lastSource, setLastSource] = useState<"firebase_ai_logic" | "cloudflare_gemini" | "guia_local" | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const nombre = status === "autenticado" ? (user?.nickname || "").trim().split(/\s+/)[0] : "";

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

  const subtitleLabel = lastSource === "firebase_ai_logic" ? "Tu asistente inteligente · Firebase AI" : "Tu asistente inteligente";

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
          className="v5-ai-panel vai"
        >
          {/* CABECERA */}
          <div className="vai-head">
            <img src={pub(LOGO_AI)} alt="" className="vai-logo" width={40} height={36} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="vai-title">VANTS AI</div>
              <div className="vai-sub truncate">{subtitleLabel}</div>
            </div>
            {messages.length > 1 && (
              <button type="button" onClick={handleReset} title="Nueva conversación" aria-label="Reiniciar conversación" className="vai-icon">
                <Trash2 size={15} />
              </button>
            )}
            <button type="button" onClick={() => setOpen(false)} title="Minimizar" aria-label="Minimizar asistente IA" className="vai-icon">
              <Minus size={18} />
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              title="Cerrar"
              aria-label="Cerrar asistente IA"
              data-testid="vants-ai-assistant-close"
              className="vai-icon"
            >
              <X size={18} />
            </button>
          </div>

          {/* CONVERSACIÓN */}
          <div ref={scrollRef} className="vai-body">
            {messages.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="vai-fila vai-fila-yo">
                  <div className="vai-burbuja vai-burbuja-yo">{m.text}</div>
                </div>
              ) : (
                <div key={m.id} className="vai-fila">
                  <img src={pub(ROBOT)} alt="" className="vai-robot" width={58} height={65} aria-hidden="true" />
                  <div className="vai-burbuja">
                    {m.id === "welcome" ? (
                      <>
                        ¡Hola{nombre ? `, ${nombre}` : ""}! 👋
                        <br />
                        ¿En qué puedo ayudarte?
                      </>
                    ) : (
                      renderMessageWithRoutes(m.text, () => setOpen(false))
                    )}
                  </div>
                </div>
              ),
            )}
            {busy && (
              <div className="vai-fila">
                <img src={pub(ROBOT)} alt="" className="vai-robot" width={58} height={65} aria-hidden="true" />
                <div className="vai-burbuja vai-pensando" aria-live="polite">
                  <span /><span /><span />
                  <span className="sr-only">Pensando respuesta…</span>
                </div>
              </div>
            )}
          </div>

          {/* ENTRADA */}
          <form onSubmit={handleSubmit} className="vai-form">
            <Zap size={18} className="vai-rayo" fill="currentColor" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="¿Qué necesitas hacer?"
              aria-label="Escribe tu pregunta para VANTS AI"
              maxLength={600}
              disabled={busy}
              data-testid="vants-ai-assistant-input"
              className="vai-input"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Enviar pregunta"
              data-testid="vants-ai-assistant-send"
              className="vai-enviar"
            >
              <SendHorizontal size={20} fill="currentColor" />
            </button>
          </form>

          {/* SUGERENCIAS RÁPIDAS */}
          <div className={`vai-sugs${messages.length > 1 ? " vai-sugs-charla" : ""}`} data-testid="vants-ai-suggestions">
            <div className="vai-sugs-t">Sugerencias rápidas:</div>
            <div className="vai-chips">
              {SUGERENCIAS.map(({ texto, pregunta, Icono }) => (
                <button key={texto} type="button" className="vai-chip" disabled={busy} onClick={() => void sendQuestion(pregunta)}>
                  <Icono size={17} aria-hidden="true" />
                  <span>{texto}</span>
                </button>
              ))}
            </div>
          </div>
        </aside>
      )}
    </>
  );
}

export default VantsAiAssistant;
