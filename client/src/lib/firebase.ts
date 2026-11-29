import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getToken as getAppCheckSdkToken,
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  type AppCheck,
} from "firebase/app-check";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
  type Unsubscribe,
} from "firebase/firestore";
import firebaseConfig from "../../../firebase-applet-config.json";

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;

// Clave pública de sitio (Site Key) de Google Cloud Fraud Defense / reCAPTCHA Enterprise para vants.cc
const DEFAULT_RECAPTCHA_ENTERPRISE_SITE_KEY =
  "6LcpXDEuAAAAAld7Brv65UhjuLPwuV5eVSbr7-qA";

const APP_CHECK_ALLOWED_HOSTS = new Set([
  "vants.cc",
  "www.vants.cc",
  "semiotic-ion-508913-r1.web.app",
  "semiotic-ion-508913-r1.firebaseapp.com",
]);

export const RECAPTCHA_ENTERPRISE_SITE_KEY = (
  (import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY as string | undefined) ||
  firebaseConfig.recaptchaSiteKey ||
  DEFAULT_RECAPTCHA_ENTERPRISE_SITE_KEY
).trim();

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const firebaseApp = app;

let appCheckInstance: AppCheck | null = null;
if (typeof window !== "undefined" && RECAPTCHA_ENTERPRISE_SITE_KEY) {
  const host = (window.location.hostname || "").toLowerCase();
  const debugEnabled = import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG === "1";
  if (APP_CHECK_ALLOWED_HOSTS.has(host) || debugEnabled) {
    try {
      if (debugEnabled) {
        (self as unknown as Record<string, unknown>).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
      }
      appCheckInstance = initializeAppCheck(app, {
        provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_ENTERPRISE_SITE_KEY),
        isTokenAutoRefreshEnabled: true,
      });
    } catch (err) {
      console.warn("[VANTS App Check] No se pudo inicializar Fraud Defense:", err);
    }
  }
}

export const appCheck = appCheckInstance;

/**
 * Obtiene un token JWT de Firebase App Check (reCAPTCHA Enterprise) para adjuntarlo
 * en `X-Firebase-AppCheck` al llamar a los Workers de Cloudflare.
 */
export async function getFirebaseAppCheckToken(forceRefresh = false): Promise<string | null> {
  if (!appCheckInstance) return null;
  try {
    const result = await Promise.race([
      getAppCheckSdkToken(appCheckInstance, forceRefresh),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
    ]);
    return result && typeof result.token === "string" && result.token ? result.token : null;
  } catch {
    return null;
  }
}

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("the client is offline")
    ) {
      console.error("Please check your Firebase configuration.");
    }
    // Permission-denied or not-found errors are expected on /test/connection
    // and confirm connectivity to the Firestore backend.
  }
}

if (typeof window !== "undefined") {
  void testConnection();
}

export async function signInWithFirebaseGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutFirebaseGoogle(): Promise<void> {
  await signOut(auth);
}

// --- Domain Types & Defensive Validators (matching firebase-blueprint.json & firestore.rules) ---

export const VALID_GAME_SLUGS = [
  "valorant",
  "cs2",
  "lol",
  "fortnite",
  "fc",
  "warzone",
  "apex",
  "rl",
  "r6",
  "sf6",
  "dota2",
] as const;
export type ValidGameSlug = (typeof VALID_GAME_SLUGS)[number];

export const VALID_REGIONS = ["LATAM-N", "LATAM-S", "NA", "EU", "BR"] as const;
export type ValidRegion = (typeof VALID_REGIONS)[number];

export const VALID_NOTE_CATEGORIES = [
  "estrategia",
  "scrim",
  "torneo",
  "mapa",
  "general",
] as const;
export type ValidNoteCategory = (typeof VALID_NOTE_CATEGORIES)[number];

export const VALID_TOURNAMENT_STATUSES = [
  "seguimiento",
  "inscrito",
  "completado",
] as const;
export type ValidTournamentStatus = (typeof VALID_TOURNAMENT_STATUSES)[number];

export interface UserPreferencesDoc {
  ownerId: string;
  gamerTag: string;
  mainGame: ValidGameSlug;
  region: ValidRegion;
  preferredRole?: string;
  bio?: string;
  notifyTournaments: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface TacticalNoteDoc {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  gameSlug: ValidGameSlug;
  category: ValidNoteCategory;
  pinned: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SavedTournamentDoc {
  id: string;
  ownerId: string;
  tournamentSlug: string;
  tournamentName: string;
  gameSlug: ValidGameSlug;
  reminderNote?: string;
  status: ValidTournamentStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

export function isValidFirestoreId(value: string): boolean {
  return VALID_ID_RE.test(value);
}

export function slugifyTournamentId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
  return cleaned || "torneo-vants";
}

function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function ensureEnum<T extends readonly string[]>(
  value: string,
  allowed: T,
  fallback: T[number],
): T[number] {
  return (allowed as readonly string[]).includes(value)
    ? (value as T[number])
    : fallback;
}

export function sanitizeUserPreferencesPayload(input: {
  gamerTag: string;
  mainGame: string;
  region: string;
  preferredRole?: string;
  bio?: string;
  notifyTournaments: boolean;
}) {
  const gamerTag = clampString(input.gamerTag, 32);
  if (!gamerTag) {
    throw new Error("El GamerTag es obligatorio (1 a 32 caracteres).");
  }
  const payload: {
    gamerTag: string;
    mainGame: ValidGameSlug;
    region: ValidRegion;
    preferredRole?: string;
    bio?: string;
    notifyTournaments: boolean;
  } = {
    gamerTag,
    mainGame: ensureEnum(input.mainGame, VALID_GAME_SLUGS, "valorant"),
    region: ensureEnum(input.region, VALID_REGIONS, "LATAM-N"),
    notifyTournaments: Boolean(input.notifyTournaments),
  };
  const role = clampString(input.preferredRole || "", 40);
  if (role) payload.preferredRole = role;
  const bio = clampString(input.bio || "", 280);
  if (bio) payload.bio = bio;
  return payload;
}

export function sanitizeTacticalNotePayload(input: {
  title: string;
  content: string;
  gameSlug: string;
  category: string;
  pinned?: boolean;
}) {
  const title = clampString(input.title, 120);
  const content = clampString(input.content, 4000);
  if (!title) {
    throw new Error("El título de la nota es obligatorio.");
  }
  if (!content) {
    throw new Error("El contenido de la nota es obligatorio.");
  }
  return {
    title,
    content,
    gameSlug: ensureEnum(input.gameSlug, VALID_GAME_SLUGS, "valorant"),
    category: ensureEnum(input.category, VALID_NOTE_CATEGORIES, "estrategia"),
    pinned: Boolean(input.pinned),
  };
}

export function sanitizeSavedTournamentPayload(input: {
  tournamentSlug?: string;
  tournamentName: string;
  gameSlug: string;
  reminderNote?: string;
  status: string;
}) {
  const tournamentName = clampString(input.tournamentName, 140);
  if (!tournamentName) {
    throw new Error("El nombre del torneo es obligatorio.");
  }
  const tournamentSlug = slugifyTournamentId(
    input.tournamentSlug || tournamentName,
  );
  if (!isValidFirestoreId(tournamentSlug)) {
    throw new Error("El identificador del torneo no es válido.");
  }
  const payload: {
    tournamentSlug: string;
    tournamentName: string;
    gameSlug: ValidGameSlug;
    reminderNote?: string;
    status: ValidTournamentStatus;
  } = {
    tournamentSlug,
    tournamentName,
    gameSlug: ensureEnum(input.gameSlug, VALID_GAME_SLUGS, "valorant"),
    status: ensureEnum(input.status, VALID_TOURNAMENT_STATUSES, "seguimiento"),
  };
  const reminderNote = clampString(input.reminderNote || "", 500);
  if (reminderNote) payload.reminderNote = reminderNote;
  return payload;
}

// --- Firestore Real-Time Subscriptions & CRUD ---

export function subscribeUserPreferences(
  userId: string,
  onData: (prefs: UserPreferencesDoc | null) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${userId}`;
  const ref = doc(db, "users", userId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(snap.data() as UserPreferencesDoc);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function saveUserPreferences(
  userId: string,
  input: {
    gamerTag: string;
    mainGame: string;
    region: string;
    preferredRole?: string;
    bio?: string;
    notifyTournaments: boolean;
  },
): Promise<void> {
  const path = `users/${userId}`;
  const clean = sanitizeUserPreferencesPayload(input);
  const ref = doc(db, "users", userId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        gamerTag: clean.gamerTag,
        mainGame: clean.mainGame,
        region: clean.region,
        preferredRole: clean.preferredRole || "",
        bio: clean.bio || "",
        notifyTournaments: clean.notifyTournaments,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: userId,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeTacticalNotes(
  userId: string,
  onData: (notes: TacticalNoteDoc[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${userId}/tactical_notes`;
  const q = query(
    collection(db, "users", userId, "tactical_notes"),
    orderBy("updatedAt", "desc"),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: TacticalNoteDoc[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<TacticalNoteDoc, "id">),
      }));
      items.sort((a, b) => Number(b.pinned) - Number(a.pinned));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createTacticalNote(
  userId: string,
  input: {
    title: string;
    content: string;
    gameSlug: string;
    category: string;
    pinned?: boolean;
  },
): Promise<string> {
  const clean = sanitizeTacticalNotePayload(input);
  const colRef = collection(db, "users", userId, "tactical_notes");
  const docRef = doc(colRef);
  const path = `users/${userId}/tactical_notes/${docRef.id}`;
  try {
    await setDoc(docRef, {
      ownerId: userId,
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTacticalNote(
  userId: string,
  noteId: string,
  patch: Partial<{
    title: string;
    content: string;
    gameSlug: string;
    category: string;
    pinned: boolean;
  }>,
): Promise<void> {
  const path = `users/${userId}/tactical_notes/${noteId}`;
  const ref = doc(db, "users", userId, "tactical_notes", noteId);
  const updateBody: {
    title?: string;
    content?: string;
    gameSlug?: ValidGameSlug;
    category?: ValidNoteCategory;
    pinned?: boolean;
    updatedAt: ReturnType<typeof serverTimestamp>;
  } = {
    updatedAt: serverTimestamp(),
  };
  if (patch.title !== undefined) {
    const t = clampString(patch.title, 120);
    if (!t) throw new Error("El título de la nota es obligatorio.");
    updateBody.title = t;
  }
  if (patch.content !== undefined) {
    const c = clampString(patch.content, 4000);
    if (!c) throw new Error("El contenido de la nota es obligatorio.");
    updateBody.content = c;
  }
  if (patch.gameSlug !== undefined) {
    updateBody.gameSlug = ensureEnum(patch.gameSlug, VALID_GAME_SLUGS, "valorant");
  }
  if (patch.category !== undefined) {
    updateBody.category = ensureEnum(patch.category, VALID_NOTE_CATEGORIES, "estrategia");
  }
  if (patch.pinned !== undefined) {
    updateBody.pinned = Boolean(patch.pinned);
  }
  try {
    await updateDoc(ref, updateBody);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTacticalNote(
  userId: string,
  noteId: string,
): Promise<void> {
  const path = `users/${userId}/tactical_notes/${noteId}`;
  try {
    await deleteDoc(doc(db, "users", userId, "tactical_notes", noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeSavedTournaments(
  userId: string,
  onData: (items: SavedTournamentDoc[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${userId}/saved_tournaments`;
  const q = query(
    collection(db, "users", userId, "saved_tournaments"),
    orderBy("updatedAt", "desc"),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: SavedTournamentDoc[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<SavedTournamentDoc, "id">),
      }));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createSavedTournament(
  userId: string,
  input: {
    tournamentSlug?: string;
    tournamentName: string;
    gameSlug: string;
    reminderNote?: string;
    status: string;
  },
): Promise<string> {
  const clean = sanitizeSavedTournamentPayload(input);
  const colRef = collection(db, "users", userId, "saved_tournaments");
  const docRef = doc(colRef);
  const path = `users/${userId}/saved_tournaments/${docRef.id}`;
  try {
    await setDoc(docRef, {
      ownerId: userId,
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSavedTournamentStatus(
  userId: string,
  bookmarkId: string,
  status: ValidTournamentStatus,
): Promise<void> {
  const path = `users/${userId}/saved_tournaments/${bookmarkId}`;
  try {
    await updateDoc(doc(db, "users", userId, "saved_tournaments", bookmarkId), {
      status: ensureEnum(status, VALID_TOURNAMENT_STATUSES, "seguimiento"),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSavedTournament(
  userId: string,
  bookmarkId: string,
): Promise<void> {
  const path = `users/${userId}/saved_tournaments/${bookmarkId}`;
  try {
    await deleteDoc(doc(db, "users", userId, "saved_tournaments", bookmarkId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
