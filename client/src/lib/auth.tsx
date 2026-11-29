/**
 * Sesión unificada de VANTS GAMES.
 * Usa Firebase Authentication (Google) como método único de acceso para que la sesión
 * desbloquee inmediatamente el perfil del jugador, clips privados, planes, tienda y torneos.
 * Si el entorno de producción activa Auth0 (VITE_AUTH_ENABLED=1) y existe una sesión previa,
 * también se respeta de forma transparente.
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Auth0Client, User } from "@auth0/auth0-spa-js";
import { useQueryClient } from "@tanstack/react-query";
import { useFirebaseAuth } from "@/components/FirebaseProvider";
import { api, setTokenProvider } from "./api";
import { getSavedPlayerAvatar, isSyncableAccountPhoto, savePlayerAvatar } from "./playerProfileMeta";

const DOMAIN = (import.meta.env.VITE_AUTH0_DOMAIN as string) || "vants.eu.auth0.com";
const CLIENT_ID = (import.meta.env.VITE_AUTH0_CLIENT_ID as string) || "oaOmNizh7HrASWfmfM29bN284IMJvqPG";
const AUDIENCE = (import.meta.env.VITE_AUTH0_AUDIENCE as string) || "https://api.vants.app";
const AUTH0_ACTIVE = import.meta.env.VITE_AUTH_ENABLED === "1";

export type AuthStatus = "cargando" | "anonimo" | "autenticado" | "no_disponible" | "error";

interface AuthCtx {
  status: AuthStatus;
  user: User | null;
  joinedAt: string | null;
  signingIn: boolean;
  authError: string | null;
  login: (opts?: { signup?: boolean; returnTo?: string }) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({
  status: "cargando",
  user: null,
  joinedAt: null,
  signingIn: false,
  authError: null,
  login: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const {
    user: fbUser,
    authReady: fbReady,
    signingIn,
    authError,
    signInWithGoogle,
    signOut: fbSignOut,
  } = useFirebaseAuth();

  const qc = useQueryClient();
  const [auth0Client, setAuth0Client] = useState<Auth0Client | null>(null);
  const [auth0User, setAuth0User] = useState<User | null>(null);
  const [auth0Ready, setAuth0Ready] = useState<boolean>(!AUTH0_ACTIVE);

  useEffect(() => {
    if (!AUTH0_ACTIVE) return;
    let vivo = true;
    (async () => {
      try {
        const { createAuth0Client } = await import("@auth0/auth0-spa-js");
        const c = await createAuth0Client({
          domain: DOMAIN,
          clientId: CLIENT_ID,
          authorizationParams: { audience: AUDIENCE, redirect_uri: window.location.origin + "/" },
          cacheLocation: "localstorage",
          useRefreshTokens: true,
          useRefreshTokensFallback: true,
        });
        const q = new URLSearchParams(window.location.search);
        if (q.has("code") && q.has("state")) {
          const r = await c.handleRedirectCallback();
          const back = (r.appState && (r.appState as any).returnTo) || "/perfil";
          window.history.replaceState({}, "", back);
          window.dispatchEvent(new PopStateEvent("popstate"));
        }
        const ok = await c.isAuthenticated();
        if (!vivo) return;
        setAuth0Client(c);
        if (ok) setAuth0User((await c.getUser()) || null);
      } catch {
        // Si Auth0 falla, Firebase Google sigue operativo sin bloquear al usuario.
      } finally {
        if (vivo) setAuth0Ready(true);
      }
    })();
    return () => {
      vivo = false;
    };
  }, []);

  // Proveedor de token para peticiones privadas: prioriza Auth0 si existe sesión, si no Firebase ID Token.
  useEffect(() => {
    if (auth0User && auth0Client) {
      setTokenProvider(async () => {
        try {
          return (await auth0Client.getTokenSilently({ authorizationParams: { audience: AUDIENCE } })) || null;
        } catch {
          return null;
        }
      });
      return;
    }
    if (fbUser) {
      setTokenProvider(async () => {
        try {
          return await fbUser.getIdToken();
        } catch {
          return null;
        }
      });
      return;
    }
    setTokenProvider(null);
  }, [auth0User, auth0Client, fbUser]);

  const unifiedUser = useMemo<User | null>(() => {
    if (fbUser) {
      return {
        sub: fbUser.uid,
        name: fbUser.displayName || undefined,
        nickname: fbUser.displayName || fbUser.email?.split("@")[0] || "Jugador VANTS",
        email: fbUser.email || undefined,
        picture: fbUser.photoURL || undefined,
      };
    }
    return auth0User;
  }, [fbUser, auth0User]);

  const joinedAt = useMemo<string | null>(() => {
    if (fbUser?.metadata?.creationTime) return fbUser.metadata.creationTime;
    const updated = (auth0User as any)?.created_at || (auth0User as any)?.updated_at;
    return typeof updated === "string" ? updated : null;
  }, [fbUser, auth0User]);

  const status: AuthStatus = useMemo(() => {
    if (unifiedUser) return "autenticado";
    if (!fbReady || !auth0Ready) return "cargando";
    return "anonimo";
  }, [unifiedUser, fbReady, auth0Ready]);

  // Al registrarse o iniciar sesión, sincroniza la foto de la cuenta automáticamente para Sala, Ranked y Perfil.
  useEffect(() => {
    if (status !== "autenticado" || !unifiedUser?.sub || !unifiedUser.picture) return;
    if (!isSyncableAccountPhoto(unifiedUser.picture)) return;
    if (!getSavedPlayerAvatar(unifiedUser.sub)) {
      savePlayerAvatar(unifiedUser.sub, unifiedUser.picture);
    }
    const syncKey = `vants_foto_auto_${unifiedUser.sub}_${unifiedUser.picture}`;
    try {
      if (window.localStorage.getItem(syncKey)) return;
      window.localStorage.setItem(syncKey, "1");
    } catch {
      return;
    }
    api("/int/perfil/foto", { method: "POST", auth: true, body: { url: unifiedUser.picture } })
      .then(() => {
        qc.invalidateQueries({ queryKey: ["/int/perfil/foto", true] });
        qc.invalidateQueries({ queryKey: ["/int/jugadores", false] });
        qc.invalidateQueries({ queryKey: ["/int/ranking", false] });
      })
      .catch(() => {
        try {
          window.localStorage.removeItem(syncKey);
        } catch {
          // ignore
        }
      });
  }, [status, unifiedUser?.sub, unifiedUser?.picture, qc]);

  const value = useMemo<AuthCtx>(
    () => ({
      status,
      user: unifiedUser,
      joinedAt,
      signingIn,
      authError,
      login: async () => {
        await signInWithGoogle();
      },
      logout: async () => {
        setTokenProvider(null);
        if (fbUser) {
          await fbSignOut();
        }
        if (auth0Client && auth0User) {
          setAuth0User(null);
          await auth0Client.logout({ logoutParams: { returnTo: window.location.origin + "/" } });
        }
      },
    }),
    [status, unifiedUser, joinedAt, signingIn, authError, signInWithGoogle, fbUser, fbSignOut, auth0Client, auth0User],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
export const AUTH_ENABLED = true;
export const AUTH0_DOMAIN = DOMAIN;
export const AUTH0_CLIENT_ID = CLIENT_ID;
