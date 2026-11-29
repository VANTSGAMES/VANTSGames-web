import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  auth,
  getFirebaseAppCheckToken,
  signInWithFirebaseGoogle,
  signOutFirebaseGoogle,
} from "@/lib/firebase";
import { setAppCheckTokenProvider } from "@/lib/api";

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
    setAppCheckTokenProvider(getFirebaseAppCheckToken);
    const unsubscribe = onAuthStateChanged(
      auth,
      (nextUser) => {
        setUser(nextUser);
        setAuthReady(true);
      },
      (err) => {
        setAuthError(formatFirebaseAuthError(err));
        setAuthReady(true);
      },
    );
    return () => {
      unsubscribe();
      setAppCheckTokenProvider(null);
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithFirebaseGoogle();
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    } finally {
      setSigningIn(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthError(null);
    try {
      await signOutFirebaseGoogle();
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
