import { useEffect, useState, type FormEvent } from "react";
import { Link } from "wouter";
import {
  Bookmark,
  Cloud,
  FileText,
  LogOut,
  Pin,
  PinOff,
  Plus,
  Sliders,
  Trash2,
} from "lucide-react";
import { PageHead, Empty, Skel } from "@/components/ui-vants";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { useFirebaseAuth } from "@/components/FirebaseProvider";
import { useFeedback } from "@/components/FeedbackProvider";
import { etiquetaJuego, opcionesJuegos } from "@/lib/juegos";
import {
  VALID_NOTE_CATEGORIES,
  VALID_REGIONS,
  VALID_TOURNAMENT_STATUSES,
  createSavedTournament,
  createTacticalNote,
  deleteSavedTournament,
  deleteTacticalNote,
  saveUserPreferences,
  subscribeSavedTournaments,
  subscribeTacticalNotes,
  subscribeUserPreferences,
  updateSavedTournamentStatus,
  updateTacticalNote,
  type SavedTournamentDoc,
  type TacticalNoteDoc,
  type UserPreferencesDoc,
  type ValidGameSlug,
  type ValidNoteCategory,
  type ValidRegion,
  type ValidTournamentStatus,
} from "@/lib/firebase";

type CloudTab = "preferencias" | "notas" | "torneos";

const CATEGORY_LABELS: Record<ValidNoteCategory, string> = {
  estrategia: "Estrategia",
  scrim: "Scrim",
  torneo: "Torneo",
  mapa: "Mapa / Callouts",
  general: "General",
};

const STATUS_LABELS: Record<ValidTournamentStatus, string> = {
  seguimiento: "En seguimiento",
  inscrito: "Inscrito",
  completado: "Completado",
};

const STATUS_CLASS: Record<ValidTournamentStatus, string> = {
  seguimiento: "tag",
  inscrito: "tag tag-ok",
  completado: "tag tag-rojo",
};

function friendlyCloudError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: string; operationType?: string };
    if (parsed.error && /permission-denied|insufficient permissions/i.test(parsed.error)) {
      return "Tu cuenta necesita correo verificado para sincronizar datos privados en la nube.";
    }
    if (parsed.error) return parsed.error;
  } catch {
    // Plain error message
  }
  return raw || "No se pudo completar la operación en la nube.";
}

export default function NubeFirebase() {
  const { user, authReady, signingIn, authError, signInWithGoogle, signOut } =
    useFirebaseAuth();
  const { toast, confirm } = useFeedback();

  const [tab, setTab] = useState<CloudTab>("notas");
  const [cloudError, setCloudError] = useState<string | null>(null);

  // Real-time Firestore state
  const [prefs, setPrefs] = useState<UserPreferencesDoc | null>(null);
  const [notes, setNotes] = useState<TacticalNoteDoc[]>([]);
  const [bookmarks, setBookmarks] = useState<SavedTournamentDoc[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Preferences form
  const [gamerTag, setGamerTag] = useState("");
  const [mainGame, setMainGame] = useState<ValidGameSlug>("valorant");
  const [region, setRegion] = useState<ValidRegion>("LATAM-N");
  const [preferredRole, setPreferredRole] = useState("");
  const [bio, setBio] = useState("");
  const [notifyTournaments, setNotifyTournaments] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Note form
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteGame, setNoteGame] = useState<ValidGameSlug>("valorant");
  const [noteCategory, setNoteCategory] = useState<ValidNoteCategory>("estrategia");
  const [noteFilterGame, setNoteFilterGame] = useState<string>("all");
  const [savingNote, setSavingNote] = useState(false);

  // Tournament bookmark form
  const [tourName, setTourName] = useState("");
  const [tourGame, setTourGame] = useState<ValidGameSlug>("valorant");
  const [tourStatus, setTourStatus] = useState<ValidTournamentStatus>("seguimiento");
  const [tourNote, setTourNote] = useState("");
  const [savingTour, setSavingTour] = useState(false);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setPrefs(null);
      setNotes([]);
      setBookmarks([]);
      setLoadingData(false);
      setCloudError(null);
      return;
    }

    setLoadingData(true);
    setCloudError(null);

    const onSubError = (err: Error) => {
      setCloudError(friendlyCloudError(err));
      setLoadingData(false);
    };

    const unsubPrefs = subscribeUserPreferences(
      user.uid,
      (data) => {
        setPrefs(data);
        if (data) {
          setGamerTag(data.gamerTag);
          setMainGame(data.mainGame);
          setRegion(data.region);
          setPreferredRole(data.preferredRole || "");
          setBio(data.bio || "");
          setNotifyTournaments(Boolean(data.notifyTournaments));
        } else if (user.displayName) {
          setGamerTag(user.displayName.slice(0, 32));
        }
        setLoadingData(false);
      },
      onSubError,
    );

    const unsubNotes = subscribeTacticalNotes(
      user.uid,
      (list) => {
        setNotes(list);
        setLoadingData(false);
      },
      onSubError,
    );

    const unsubTours = subscribeSavedTournaments(
      user.uid,
      (list) => {
        setBookmarks(list);
        setLoadingData(false);
      },
      onSubError,
    );

    return () => {
      unsubPrefs();
      unsubNotes();
      unsubTours();
    };
  }, [authReady, user]);

  const handleSavePrefs = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingPrefs(true);
    setCloudError(null);
    try {
      await saveUserPreferences(user.uid, {
        gamerTag,
        mainGame,
        region,
        preferredRole,
        bio,
        notifyTournaments,
      });
      toast({ kind: "ok", title: "Preferencias guardadas en la nube." });
    } catch (err) {
      const msg = friendlyCloudError(err);
      setCloudError(msg);
      toast({ kind: "error", title: msg });
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleCreateNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingNote(true);
    setCloudError(null);
    try {
      await createTacticalNote(user.uid, {
        title: noteTitle,
        content: noteContent,
        gameSlug: noteGame,
        category: noteCategory,
        pinned: false,
      });
      setNoteTitle("");
      setNoteContent("");
      toast({ kind: "ok", title: "Nota táctica sincronizada." });
    } catch (err) {
      const msg = friendlyCloudError(err);
      setCloudError(msg);
      toast({ kind: "error", title: msg });
    } finally {
      setSavingNote(false);
    }
  };

  const handleTogglePin = async (note: TacticalNoteDoc) => {
    if (!user) return;
    try {
      await updateTacticalNote(user.uid, note.id, { pinned: !note.pinned });
    } catch (err) {
      toast({ kind: "error", title: friendlyCloudError(err) });
    }
  };

  const handleDeleteNote = async (note: TacticalNoteDoc) => {
    if (!user) return;
    const accepted = await confirm({
      title: "Eliminar nota táctica",
      description: `¿Seguro que deseas eliminar "${note.title}" de tu nube privada?`,
      confirmLabel: "Eliminar",
      danger: true,
    });
    if (!accepted) return;
    try {
      await deleteTacticalNote(user.uid, note.id);
      toast({ kind: "ok", title: "Nota eliminada." });
    } catch (err) {
      toast({ kind: "error", title: friendlyCloudError(err) });
    }
  };

  const handleCreateBookmark = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingTour(true);
    setCloudError(null);
    try {
      await createSavedTournament(user.uid, {
        tournamentName: tourName,
        gameSlug: tourGame,
        status: tourStatus,
        reminderNote: tourNote,
      });
      setTourName("");
      setTourNote("");
      toast({ kind: "ok", title: "Torneo guardado en tu seguimiento." });
    } catch (err) {
      const msg = friendlyCloudError(err);
      setCloudError(msg);
      toast({ kind: "error", title: msg });
    } finally {
      setSavingTour(false);
    }
  };

  const handleUpdateBookmarkStatus = async (
    item: SavedTournamentDoc,
    nextStatus: ValidTournamentStatus,
  ) => {
    if (!user) return;
    try {
      await updateSavedTournamentStatus(user.uid, item.id, nextStatus);
      toast({ kind: "ok", title: `Estado actualizado a ${STATUS_LABELS[nextStatus]}.` });
    } catch (err) {
      toast({ kind: "error", title: friendlyCloudError(err) });
    }
  };

  const handleDeleteBookmark = async (item: SavedTournamentDoc) => {
    if (!user) return;
    const accepted = await confirm({
      title: "Quitar torneo guardado",
      description: `¿Quitar "${item.tournamentName}" de tu lista privada?`,
      confirmLabel: "Quitar",
      danger: true,
    });
    if (!accepted) return;
    try {
      await deleteSavedTournament(user.uid, item.id);
      toast({ kind: "ok", title: "Torneo quitado de tu lista." });
    } catch (err) {
      toast({ kind: "error", title: friendlyCloudError(err) });
    }
  };

  const juegos = opcionesJuegos();
  const visibleNotes =
    noteFilterGame === "all"
      ? notes
      : notes.filter((n) => n.gameSlug === noteFilterGame);

  return (
    <>
      <PageHead
        eyebrow="Sincronización privada"
        title="VANTS Cloud"
        lead="Guarda tus preferencias competitivas, notas tácticas y torneos en seguimiento con sincronización en tiempo real."
      />

      <div className="wrap grid gap-6 pb-16">
        {!authReady ? (
          <Skel n={3} />
        ) : !user ? (
          <section
            className="panel panel-pad chamfer grid gap-6 md:grid-cols-[1.2fr_1fr] items-center"
            data-testid="firebase-signin-card"
          >
            <div className="grid gap-3">
              <div className="flex items-center gap-2 eyebrow">
                <Cloud className="w-4 h-4" aria-hidden />
                <span>Espacio privado en tiempo real</span>
              </div>
              <h2 className="d-2">Conecta tu cuenta de Google para activar tu nube</h2>
              <p className="muted" style={{ maxWidth: "60ch" }}>
                Tus notas de scrims, ajustes competitivos y torneos guardados se sincronizan
                exclusivamente bajo tu cuenta verificada de Google, sin compartirlos con terceros.
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-4">
                <GoogleSignInButton
                  onClick={() => void signInWithGoogle()}
                  disabled={signingIn}
                  label={signingIn ? "Conectando con Google…" : "Continuar con Google"}
                />
                <Link href="/torneos" className="link-arrow">
                  Explorar torneos →
                </Link>
              </div>
              {authError && (
                <p
                  className="small pt-1"
                  role="alert"
                  style={{ color: "#ff5468" }}
                  data-testid="firebase-auth-error"
                >
                  {authError}
                </p>
              )}
            </div>

            <div className="grid gap-3">
              <div className="panel p-4 grid gap-1">
                <span className="eyebrow">01 · Preferencias</span>
                <p className="small muted">
                  Define tu GamerTag, juego principal entre los 9 títulos de VANTS y región.
                </p>
              </div>
              <div className="panel p-4 grid gap-1">
                <span className="eyebrow">02 · Cuaderno táctico</span>
                <p className="small muted">
                  Organiza estrategias, callouts y notas de scrims con fijado instantáneo.
                </p>
              </div>
              <div className="panel p-4 grid gap-1">
                <span className="eyebrow">03 · Seguimiento de torneos</span>
                <p className="small muted">
                  Marca torneos en seguimiento, inscritos o completados con notas personales.
                </p>
              </div>
            </div>
          </section>
        ) : (
          <>
            {/* Active user bar */}
            <section
              className="panel panel-pad flex flex-wrap items-center justify-between gap-4"
              data-testid="firebase-user-bar"
            >
              <div className="flex items-center gap-4 min-w-0">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || "Cuenta conectada"}
                    width={48}
                    height={48}
                    className="chamfer object-cover shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div
                    className="chamfer flex items-center justify-center font-bold shrink-0"
                    style={{
                      width: 48,
                      height: 48,
                      background: "var(--grafito-2)",
                      color: "var(--gris-1)",
                    }}
                  >
                    {(prefs?.gamerTag || user.displayName || "V").slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="eyebrow">Cuenta sincronizada</div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="d-3 truncate">
                      {prefs?.gamerTag || user.displayName || "Jugador VANTS"}
                    </h2>
                    {prefs && (
                      <span className="tag tag-ok">
                        {etiquetaJuego(prefs.mainGame)} · {prefs.region}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="btn btn-sm inline-flex items-center gap-2"
                  onClick={() => void signOut()}
                  data-testid="firebase-signout-btn"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden />
                  Cerrar sesión
                </button>
              </div>
            </section>

            {cloudError && (
              <div
                className="panel panel-pad"
                role="alert"
                style={{ borderColor: "#ff5468" }}
              >
                <p className="small" style={{ color: "#ff5468" }}>
                  {cloudError}
                </p>
              </div>
            )}

            {/* Tabs */}
            <div className="tabs" role="tablist" aria-label="Secciones de VANTS Cloud">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "notas"}
                className={"tab inline-flex items-center gap-2" + (tab === "notas" ? " is-active" : "")}
                onClick={() => setTab("notas")}
                data-testid="cloud-tab-notas"
              >
                <FileText className="w-4 h-4" aria-hidden />
                Notas tácticas ({notes.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "torneos"}
                className={"tab inline-flex items-center gap-2" + (tab === "torneos" ? " is-active" : "")}
                onClick={() => setTab("torneos")}
                data-testid="cloud-tab-torneos"
              >
                <Bookmark className="w-4 h-4" aria-hidden />
                Torneos guardados ({bookmarks.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "preferencias"}
                className={"tab inline-flex items-center gap-2" + (tab === "preferencias" ? " is-active" : "")}
                onClick={() => setTab("preferencias")}
                data-testid="cloud-tab-preferencias"
              >
                <Sliders className="w-4 h-4" aria-hidden />
                Preferencias competitivas
              </button>
            </div>

            {loadingData ? (
              <Skel n={3} />
            ) : tab === "notas" ? (
              <div className="grid gap-6 lg:grid-cols-[380px_1fr] items-start">
                <form
                  onSubmit={handleCreateNote}
                  className="panel panel-pad chamfer grid gap-4"
                  data-testid="form-cloud-note"
                >
                  <div className="eyebrow">Nueva nota</div>
                  <h3 className="d-3">Guardar estrategia o scrim</h3>
                  <div className="field">
                    <label htmlFor="cloud-note-title">Título</label>
                    <input
                      id="cloud-note-title"
                      className="input"
                      value={noteTitle}
                      onChange={(e) => setNoteTitle(e.target.value)}
                      placeholder="Ej. Execute A en Ascent · Pistolas"
                      maxLength={120}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="field">
                      <label htmlFor="cloud-note-game">Videojuego</label>
                      <select
                        id="cloud-note-game"
                        className="input"
                        value={noteGame}
                        onChange={(e) => setNoteGame(e.target.value as ValidGameSlug)}
                      >
                        {juegos.map((g) => (
                          <option key={g.value} value={g.value}>
                            {g.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="cloud-note-cat">Categoría</label>
                      <select
                        id="cloud-note-cat"
                        className="input"
                        value={noteCategory}
                        onChange={(e) => setNoteCategory(e.target.value as ValidNoteCategory)}
                      >
                        {VALID_NOTE_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {CATEGORY_LABELS[c]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="cloud-note-content">Contenido</label>
                    <textarea
                      id="cloud-note-content"
                      className="input"
                      rows={5}
                      value={noteContent}
                      onChange={(e) => setNoteContent(e.target.value)}
                      placeholder="Anota tiempos, rotaciones, composición de equipo o correcciones de VOD..."
                      maxLength={4000}
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    className="btn btn-rojo inline-flex items-center justify-center gap-2"
                    disabled={savingNote}
                  >
                    <Plus className="w-4 h-4" aria-hidden />
                    {savingNote ? "Guardando…" : "Guardar nota"}
                  </button>
                </form>

                <div className="grid gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="d-3">Cuaderno sincronizado</h3>
                    <select
                      aria-label="Filtrar notas por videojuego"
                      className="input"
                      style={{ maxWidth: 220 }}
                      value={noteFilterGame}
                      onChange={(e) => setNoteFilterGame(e.target.value)}
                    >
                      <option value="all">Todos los juegos</option>
                      {juegos.map((g) => (
                        <option key={g.value} value={g.value}>
                          {g.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {visibleNotes.length === 0 ? (
                    <Empty
                      code="cuaderno"
                      title="Aún no tienes notas tácticas"
                      text="Crea tu primera nota para tener tus planes de partida sincronizados en todos tus dispositivos."
                    />
                  ) : (
                    <div className="grid gap-4">
                      {visibleNotes.map((note) => (
                        <article
                          key={note.id}
                          className="panel panel-pad grid gap-3"
                          style={
                            note.pinned
                              ? { boxShadow: "inset 0 2px 0 var(--rojo)" }
                              : undefined
                          }
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="grid gap-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="tag">{etiquetaJuego(note.gameSlug)}</span>
                                <span className="tag">{CATEGORY_LABELS[note.category]}</span>
                                {note.pinned && <span className="tag tag-rojo">Fijada</span>}
                              </div>
                              <h4 className="d-3">{note.title}</h4>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                className="btn btn-sm"
                                title={note.pinned ? "Desfijar" : "Fijar"}
                                onClick={() => void handleTogglePin(note)}
                              >
                                {note.pinned ? (
                                  <PinOff className="w-3.5 h-3.5" aria-hidden />
                                ) : (
                                  <Pin className="w-3.5 h-3.5" aria-hidden />
                                )}
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm"
                                title="Eliminar nota"
                                onClick={() => void handleDeleteNote(note)}
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden />
                              </button>
                            </div>
                          </div>
                          <p className="small muted whitespace-pre-wrap">{note.content}</p>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : tab === "torneos" ? (
              <div className="grid gap-6 lg:grid-cols-[380px_1fr] items-start">
                <form
                  onSubmit={handleCreateBookmark}
                  className="panel panel-pad chamfer grid gap-4"
                  data-testid="form-cloud-tournament"
                >
                  <div className="eyebrow">Seguimiento</div>
                  <h3 className="d-3">Guardar torneo VANTS</h3>
                  <div className="field">
                    <label htmlFor="cloud-tour-name">Nombre del torneo</label>
                    <input
                      id="cloud-tour-name"
                      className="input"
                      value={tourName}
                      onChange={(e) => setTourName(e.target.value)}
                      placeholder="Ej. Copa VANTS VALORANT Apertura"
                      maxLength={140}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="field">
                      <label htmlFor="cloud-tour-game">Videojuego</label>
                      <select
                        id="cloud-tour-game"
                        className="input"
                        value={tourGame}
                        onChange={(e) => setTourGame(e.target.value as ValidGameSlug)}
                      >
                        {juegos.map((g) => (
                          <option key={g.value} value={g.value}>
                            {g.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="cloud-tour-status">Estado</label>
                      <select
                        id="cloud-tour-status"
                        className="input"
                        value={tourStatus}
                        onChange={(e) =>
                          setTourStatus(e.target.value as ValidTournamentStatus)
                        }
                      >
                        {VALID_TOURNAMENT_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {STATUS_LABELS[s]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="cloud-tour-note">Nota personal (opcional)</label>
                    <textarea
                      id="cloud-tour-note"
                      className="input"
                      rows={3}
                      value={tourNote}
                      onChange={(e) => setTourNote(e.target.value)}
                      placeholder="Check-in 30 min antes, confirmar suplente..."
                      maxLength={500}
                    />
                  </div>
                  <button
                    type="submit"
                    className="btn btn-rojo inline-flex items-center justify-center gap-2"
                    disabled={savingTour}
                  >
                    <Plus className="w-4 h-4" aria-hidden />
                    {savingTour ? "Guardando…" : "Añadir a mi lista"}
                  </button>
                </form>

                <div className="grid gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="d-3">Torneos en seguimiento</h3>
                    <Link href="/torneos/competir" className="link-arrow">
                      Ver torneos abiertos →
                    </Link>
                  </div>

                  {bookmarks.length === 0 ? (
                    <Empty
                      code="torneos"
                      title="No tienes torneos guardados"
                      text="Agrega los torneos que te interesan para llevar tu control de inscripción y recordatorios."
                    />
                  ) : (
                    <div className="grid gap-4">
                      {bookmarks.map((item) => (
                        <article
                          key={item.id}
                          className="panel panel-pad flex flex-wrap items-start justify-between gap-4"
                        >
                          <div className="grid gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="tag">{etiquetaJuego(item.gameSlug)}</span>
                              <span className={STATUS_CLASS[item.status]}>
                                {STATUS_LABELS[item.status]}
                              </span>
                            </div>
                            <h4 className="d-3">{item.tournamentName}</h4>
                            {item.reminderNote && (
                              <p className="small muted">{item.reminderNote}</p>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              aria-label={`Estado de ${item.tournamentName}`}
                              className="input"
                              style={{ width: "auto" }}
                              value={item.status}
                              onChange={(e) =>
                                void handleUpdateBookmarkStatus(
                                  item,
                                  e.target.value as ValidTournamentStatus,
                                )
                              }
                            >
                              {VALID_TOURNAMENT_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {STATUS_LABELS[s]}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              className="btn btn-sm"
                              title="Quitar torneo"
                              onClick={() => void handleDeleteBookmark(item)}
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden />
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSavePrefs}
                className="panel panel-pad chamfer grid gap-5 max-w-2xl"
                data-testid="form-cloud-prefs"
              >
                <div className="eyebrow">Perfil sincronizado</div>
                <h3 className="d-3">Preferencias competitivas</h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="field">
                    <label htmlFor="pref-gamertag">GamerTag</label>
                    <input
                      id="pref-gamertag"
                      className="input"
                      value={gamerTag}
                      onChange={(e) => setGamerTag(e.target.value)}
                      placeholder="Tu nick competitivo"
                      maxLength={32}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pref-role">Rol preferido (opcional)</label>
                    <input
                      id="pref-role"
                      className="input"
                      value={preferredRole}
                      onChange={(e) => setPreferredRole(e.target.value)}
                      placeholder="IGL, Entry, Soporte, Flex..."
                      maxLength={40}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pref-game">Videojuego principal</label>
                    <select
                      id="pref-game"
                      className="input"
                      value={mainGame}
                      onChange={(e) => setMainGame(e.target.value as ValidGameSlug)}
                    >
                      {juegos.map((g) => (
                        <option key={g.value} value={g.value}>
                          {g.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="pref-region">Región de servidores</label>
                    <select
                      id="pref-region"
                      className="input"
                      value={region}
                      onChange={(e) => setRegion(e.target.value as ValidRegion)}
                    >
                      {VALID_REGIONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="pref-bio">Bio competitiva (opcional)</label>
                  <textarea
                    id="pref-bio"
                    className="input"
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Horario de prácticas, experiencia en torneos, objetivos de temporada..."
                    maxLength={280}
                  />
                </div>
                <label className="flex items-center gap-3 small cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyTournaments}
                    onChange={(e) => setNotifyTournaments(e.target.checked)}
                  />
                  <span>Mantener activos los recordatorios de torneos en mi nube</span>
                </label>
                <div>
                  <button
                    type="submit"
                    className="btn btn-rojo"
                    disabled={savingPrefs}
                  >
                    {savingPrefs ? "Guardando…" : "Guardar preferencias"}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </>
  );
}
