import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { DEF_V1 } from "@/lib/emblemaV1";
import { pngInsignia, useCatalogoInsignias } from "./Insignia3D";
import {
  DEFAULT_GRANTED_BADGES,
  FOUNDER_AUTO_LIMIT,
  MAX_VITRINA_BADGES,
  getGrantedBadges,
  getSavedBadgeShowcase,
  saveBadgeShowcase,
} from "@/lib/playerProfileMeta";

type BadgeCatalogMeta = {
  code: string;
  label: string;
  requisito: string;
};

const VITRINA_ORDER: BadgeCatalogMeta[] = [
  { code: "SOCIO", label: "VANTS", requisito: "Owner Oficial de la Organización." },
  { code: "PRO", label: "PRO", requisito: "Tener activo el plan VANTS PRO." },
  { code: "PLUS", label: "PLUS", requisito: "Tener activo un plan VANTS Plus o pase de temporada." },
  { code: "CREATOR", label: "CREATOR", requisito: "Tener activo el plan VANTS CREATOR." },
  { code: "FOUNDER", label: "FOUNDER", requisito: `Otorgada automáticamente a los primeros ${FOUNDER_AUTO_LIMIT} jugadores registrados en VANTS.` },
  { code: "MEMBER", label: "MEMBER", requisito: "Otorgada automáticamente al registrarte en VANTS." },
  { code: "VERIFIED", label: "VERIFIED", requisito: "Vincular al menos una cuenta competitiva verificada (FACEIT o Riot)." },
  { code: "PARTNER", label: "PARTNER", requisito: "Incluida con el plan Socio de VANTS o por invitación oficial de la organización." },
  { code: "RISING STAR", label: "RISING STAR", requisito: "Subir de rango y destacar en partidas verificadas del circuito." },
  { code: "ROSTER", label: "ROSTER VANTS", requisito: "Formar parte del roster oficial de VANTS GAMES." },
  { code: "STREAMER", label: "STREAMER", requisito: "Vincular tu canal de Twitch o Kick en tu perfil." },
  { code: "ELITE", label: "ELITE", requisito: "Alcanzar nivel alto en FACEIT o división competitiva superior." },
  { code: "CHAMPION", label: "CHAMPION", requisito: "Ganar un torneo oficial organizado por VANTS." },
  { code: "TOP 10", label: "TOP 10", requisito: "Entrar en el Top 10 del ranking oficial de VANTS Ranked." },
  { code: "VETERAN", label: "VETERAN", requisito: "Mantener actividad competitiva constante en la plataforma." },
  { code: "CAPITAN", label: "CAPITÁN", requisito: "Crear o capitanear un equipo registrado en VANTS." },
  { code: "CLIPPER", label: "CLIPPER", requisito: "Subir tus mejores jugadas en Mis clips." },
  { code: "FORTNITE", label: "FORTNITE", requisito: "Vincular tu cuenta de Epic Games en Cuentas vinculadas." },
];

/** Hook reactivo para leer la vitrina guardada del jugador y reaccionar al instante al guardarla. */
export function useVitrinaGuardada(uid: string | null | undefined): string[] {
  const [codes, setCodes] = useState<string[]>(() => getSavedBadgeShowcase(uid));

  useEffect(() => {
    setCodes(getSavedBadgeShowcase(uid));
    const onUpdate = () => setCodes(getSavedBadgeShowcase(uid));
    window.addEventListener("vants:vitrina-updated", onUpdate);
    window.addEventListener("storage", onUpdate);
    return () => {
      window.removeEventListener("vants:vitrina-updated", onUpdate);
      window.removeEventListener("storage", onUpdate);
    };
  }, [uid]);

  return codes;
}

export function VitrinaInsignias({
  apiBadges,
  extraBadges,
  sello,
  fundador = false,
}: {
  apiBadges?: string[] | null;
  extraBadges?: string[] | null;
  sello?: string | null;
  fundador?: boolean;
}) {
  const { user } = useAuth();
  const cat = useCatalogoInsignias();

  const unlockedList = useMemo(
    () =>
      getGrantedBadges({
        apiBadges: [...(apiBadges || []), ...(extraBadges || [])],
        fundador,
        sello,
        registered: true,
      }),
    [apiBadges, extraBadges, fundador, sello],
  );
  const unlockedSet = useMemo(() => new Set(unlockedList), [unlockedList]);

  const catalogByCode = useMemo(() => {
    const map = new Map<string, { label: string; requisito: string }>();
    for (const item of VITRINA_ORDER) {
      map.set(item.code, { label: item.label, requisito: item.requisito });
    }
    for (const b of cat.data?.catalogo || []) {
      const code = b.code.trim().toUpperCase();
      if (!code || !DEF_V1[code]) continue;
      const existing = map.get(code);
      map.set(code, {
        label: code === "SOCIO" ? "VANTS" : existing?.label || (code === "FOUNDER" ? "FOUNDER" : b.nombre.toUpperCase()),
        requisito:
          code === "SOCIO"
            ? "Owner Oficial de la Organización."
            : code === "PARTNER"
              ? "Incluida con el plan Socio de VANTS o por invitación oficial de la organización."
              : code === "FOUNDER"
                ? `Otorgada automáticamente a los primeros ${FOUNDER_AUTO_LIMIT} jugadores registrados en VANTS.`
                : code === "MEMBER"
                  ? "Otorgada automáticamente al registrarte en VANTS."
                  : b.requisito || existing?.requisito || "Cumple el requisito oficial en VANTS.",
      });
    }
    return map;
  }, [cat.data?.catalogo]);

  const defaultSelected = useMemo(() => {
    const saved = getSavedBadgeShowcase(user?.sub).filter((c) => unlockedSet.has(c));
    if (saved.length > 0) return saved;
    const base: string[] = [];
    if (sello && unlockedSet.has(sello.toUpperCase())) base.push(sello.toUpperCase());
    if (fundador && !base.includes("SOCIO")) base.push("SOCIO");
    for (const def of DEFAULT_GRANTED_BADGES) {
      if (unlockedSet.has(def) && !base.includes(def)) base.push(def);
    }
    return base.slice(0, MAX_VITRINA_BADGES);
  }, [user?.sub, unlockedSet, sello, fundador]);

  const [selected, setSelected] = useState<string[]>(defaultSelected);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "info"; text: string } | null>(null);

  useEffect(() => {
    setSelected(defaultSelected);
  }, [defaultSelected.join("|")]);

  const toggleBadge = (code: string) => {
    setNotice(null);
    if (!unlockedSet.has(code)) {
      const info = catalogByCode.get(code);
      setNotice({
        kind: "info",
        text: `${info?.label || code} bloqueada: ${info?.requisito || "Cumple el requisito para desbloquearla."}`,
      });
      return;
    }
    setSelected((prev) => {
      if (prev.includes(code)) return prev.filter((c) => c !== code);
      if (prev.length >= MAX_VITRINA_BADGES) {
        setNotice({ kind: "info", text: `Puedes elegir hasta ${MAX_VITRINA_BADGES} insignias en tu vitrina.` });
        return prev;
      }
      return [...prev, code];
    });
  };

  const move = (idx: number, dir: -1 | 1) => {
    setNotice(null);
    setSelected((prev) => {
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const remove = (code: string) => {
    setNotice(null);
    setSelected((prev) => prev.filter((c) => c !== code));
  };

  const guardar = async () => {
    setSaving(true);
    setNotice(null);
    const saved = saveBadgeShowcase(user?.sub, selected);
    try {
      await api("/int/insignias/vitrina", {
        method: "POST",
        auth: true,
        body: { insignias: saved, principal: saved[0] || null },
      });
    } catch {
      // Se conserva guardada localmente si el endpoint remoto aún no soporta vitrina personalizada.
    } finally {
      setSaving(false);
      setNotice({
        kind: "ok",
        text: saved[0]
          ? `Vitrina guardada. ${catalogByCode.get(saved[0])?.label || saved[0]} ahora aparece sobre tu avatar.`
          : "Vitrina actualizada.",
      });
    }
  };

  return (
    <section className="panel panel-pad grid gap-5" data-testid="vitrina-insignias" aria-labelledby="vitrina-insignias-titulo">
      <div>
        <h2 id="vitrina-insignias-titulo" className="d-3">VITRINA DE INSIGNIAS</h2>
        <p className="small muted mt-1">
          Elige hasta {MAX_VITRINA_BADGES} insignias para exhibir en tu ficha pública y ordénalas a tu gusto. La posición #1 se coloca sobre tu avatar en Perfil, Sala y Ranked. Pasa el cursor por cada una para ver su requisito.
        </p>
      </div>

      {/* Lista ordenada de insignias elegidas */}
      <div className="grid gap-2.5" data-testid="vitrina-slots">
        {selected.length === 0 ? (
          <div className="p-4 border text-sm muted" style={{ borderColor: "var(--linea-suave)", background: "var(--negro)" }}>
            Selecciona al menos una insignia desbloqueada abajo (tienes <strong>FOUNDER</strong> y <strong>MEMBER</strong> otorgadas automáticamente).
          </div>
        ) : (
          selected.map((code, idx) => {
            const meta = catalogByCode.get(code);
            const label = meta?.label || DEF_V1[code]?.n || code;
            return (
              <div
                key={code}
                className="flex items-center justify-between gap-3 px-4 py-3 border"
                style={{
                  borderColor: idx === 0 ? "rgba(255,13,46,.45)" : "var(--linea-suave)",
                  background: "var(--negro)",
                }}
                data-testid={`vitrina-slot-${idx + 1}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="num muted text-sm w-5 text-center shrink-0">{idx + 1}</span>
                  <img
                    src={pngInsignia(code, 72, true)}
                    alt={label}
                    width={36}
                    height={36}
                    style={{ width: 36, height: 36 }}
                    draggable={false}
                  />
                  <div className="min-w-0 flex flex-wrap items-center gap-2">
                    <span className="d-3 truncate">{label}</span>
                    {idx === 0 && <span className="tag tag-rojo">En avatar</span>}
                  </div>
                </div>
                <div className="flex items-center shrink-0 border" style={{ borderColor: "var(--linea-suave)" }}>
                  <button
                    type="button"
                    className="w-9 h-8 grid place-items-center muted hover:text-white hover:bg-[var(--grafito-2)] transition-colors disabled:opacity-30 cursor-pointer"
                    onClick={() => move(idx, -1)}
                    disabled={idx === 0}
                    aria-label={`Subir ${label}`}
                    title="Subir prioridad"
                    data-testid={`vitrina-up-${code}`}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="w-9 h-8 grid place-items-center muted hover:text-white hover:bg-[var(--grafito-2)] transition-colors border-l disabled:opacity-30 cursor-pointer"
                    style={{ borderColor: "var(--linea-suave)" }}
                    onClick={() => move(idx, 1)}
                    disabled={idx === selected.length - 1}
                    aria-label={`Bajar ${label}`}
                    title="Bajar prioridad"
                    data-testid={`vitrina-down-${code}`}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="w-9 h-8 grid place-items-center muted hover:text-[#ff5468] hover:bg-[var(--grafito-2)] transition-colors border-l cursor-pointer"
                    style={{ borderColor: "var(--linea-suave)" }}
                    onClick={() => remove(code)}
                    aria-label={`Quitar ${label}`}
                    title="Quitar de la vitrina"
                    data-testid={`vitrina-remove-${code}`}
                  >
                    ×
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Cuadrícula de selección de insignias */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5" data-testid="vitrina-grid">
        {VITRINA_ORDER.map((item) => {
          const unlocked = unlockedSet.has(item.code);
          const active = selected.includes(item.code);
          const meta = catalogByCode.get(item.code) || item;
          return (
            <button
              key={item.code}
              type="button"
              onClick={() => toggleBadge(item.code)}
              title={`${meta.label} — ${meta.requisito}`}
              aria-pressed={active}
              className="p-3.5 border grid justify-items-center gap-2 text-center transition-colors cursor-pointer"
              style={{
                borderColor: active ? "var(--rojo)" : "var(--linea-suave)",
                background: active ? "rgba(255, 13, 46, 0.1)" : "var(--negro)",
                opacity: unlocked ? 1 : 0.62,
              }}
              data-testid={`vitrina-badge-${item.code}`}
            >
              <img
                src={pngInsignia(item.code, 96, unlocked)}
                alt={meta.label}
                width={44}
                height={44}
                style={{ width: 44, height: 44 }}
                draggable={false}
              />
              <span
                className="text-[10px] font-bold uppercase tracking-wider leading-tight"
                style={{ color: active ? "var(--blanco)" : unlocked ? "var(--gris-1)" : "var(--gris-3)" }}
              >
                {meta.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Botón guardar y contador */}
      <div className="flex flex-wrap items-center gap-4 pt-1">
        <button
          type="button"
          className="btn btn-rojo"
          disabled={saving}
          onClick={guardar}
          data-testid="button-guardar-vitrina"
        >
          {saving ? "Guardando…" : "GUARDAR VITRINA"}
        </button>
        <span className="small muted num" data-testid="vitrina-count">
          {selected.length}/{MAX_VITRINA_BADGES}
        </span>
        {notice && (
          <span
            className="small"
            role={notice.kind === "ok" ? "status" : "alert"}
            style={{ color: notice.kind === "ok" ? "var(--ok)" : "var(--gris-1)" }}
            data-testid="vitrina-status"
          >
            {notice.text}
          </span>
        )}
      </div>
    </section>
  );
}
