import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { User } from "firebase/auth";
import { setAppCheckTokenProvider } from "@/lib/api";
import { shouldUseVantsIdentity } from "@/lib/vantsIdentity";

/**
 * Firebase (Auth, Firestore y App Check, ~600 KB) se carga aparte del JS inicial.
 * En vants.cc la sesión es VANTS Identity, así que Firebase se inicia en reposo
 * (requestIdleCallback) y no retrasa la primera pintura; en otros hosts se inicia al montar.
 */
const cargarFirebase = () => import("@/lib/firebase");
const cargarAuth = () => import("firebase/auth");
const EN_REPOSO =
  typeof window !== "undefined" &&
  shouldUseVantsIdentity(window.location.hostname, import.meta.env.VITE_AUTH_ENABLED as string | undefined);

interface FirebaseAuthContextValue {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

const FirebaseAuthContext = createContext<FirebaseAuthContextValue | null>(null);

function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code || "")
      : "";
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
    return "Se cerró la ventana de acceso antes de completar el inicio de sesión.";
  }
  if (code === "auth/popup-blocked") {
    return "Tu navegador bloqueó la ventana emergente de Google. Habilita ventanas emergentes e inténtalo de nuevo.";
  }
  if (code === "auth/unauthorized-domain") {
    return "Este dominio aún no está autorizado en Firebase Authentication para iniciar sesión con Google.";
  }
  if (code === "auth/network-request-failed") {
    return "No hubo conexión con Firebase Authentication. Comprueba tu red e inténtalo de nuevo.";
  }
  return error instanceof Error
    ? error.message
    : "No se pudo completar el inicio de sesión con Google.";
}

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    let unsubscribe: (() => void) | null = null;
    // App Check: el token se pide cargando Firebase solo cuando una llamada lo necesita.
    setAppCheckTokenProvider(async () => (await cargarFirebase()).getFirebaseAppCheckToken());
    const iniciar = () => {
      Promise.all([cargarFirebase(), cargarAuth()])
        .then(([fb, fa]) => {
          if (!vivo) return;
          unsubscribe = fa.onAuthStateChanged(
            fb.auth,
            (nextUser) => {
              setUser(nextUser);
              setAuthReady(true);
            },
            (err) => {
              setAuthError(formatFirebaseAuthError(err));
              setAuthReady(true);
            },
          );
        })
        .catch((err) => {
          if (!vivo) return;
          setAuthError(formatFirebaseAuthError(err));
          setAuthReady(true);
        });
    };
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    let idle: number | null = null;
    let tiempo: ReturnType<typeof setTimeout> | null = null;
    if (!EN_REPOSO) iniciar();
    else if (w.requestIdleCallback) idle = w.requestIdleCallback(iniciar, { timeout: 4000 });
    else tiempo = setTimeout(iniciar, 2500);
    return () => {
      vivo = false;
      if (idle !== null) w.cancelIdleCallback?.(idle);
      if (tiempo) clearTimeout(tiempo);
      unsubscribe?.();
      setAppCheckTokenProvider(null);
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await (await cargarFirebase()).signInWithFirebaseGoogle();
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    } finally {
      setSigningIn(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthError(null);
    try {
      await (await cargarFirebase()).signOutFirebaseGoogle();
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    }
  }, []);

  const clearError = useCallback(() => setAuthError(null), []);

  const value = useMemo<FirebaseAuthContextValue>(
    () => ({
      user,
      authReady,
      signingIn,
      authError,
      signInWithGoogle,
      signOut: handleSignOut,
      clearError,
    }),
    [user, authReady, signingIn, authError, signInWithGoogle, handleSignOut, clearError],
  );

  return (
    <FirebaseAuthContext.Provider value={value}>
      {children}
    </FirebaseAuthContext.Provider>
  );
}

export function useFirebaseAuth(): FirebaseAuthContextValue {
  const ctx = useContext(FirebaseAuthContext);
  if (!ctx) {
    throw new Error("useFirebaseAuth debe usarse dentro de FirebaseProvider.");
  }
  return ctx;
}
