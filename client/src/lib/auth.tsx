/**
 * Sesión unificada de VANTS GAMES.
 * - En producción (https://vants.cc): usa VANTS Identity first-party (Google OIDC PKCE
 *   en /auth/google/start + cookie HttpOnly + /auth/refresh + JWT RS256 aceptado por
 *   vants, vants-integraciones y vants-functions).
 * - En entornos de vista previa (AI Studio / localhost): mantiene Firebase Authentication (Google).
 * - Si existe una sesión heredada de Auth0 (VITE_AUTH_ENABLED=1), también se respeta de forma transparente.
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Auth0Client, User } from "@auth0/auth0-spa-js";
import { useQueryClient } from "@tanstack/react-query";
import { useFirebaseAuth } from "@/components/FirebaseProvider";
import { api, setTokenProvider } from "./api";
import { getSavedPlayerAvatar, isSyncableAccountPhoto, savePlayerAvatar } from "./playerProfileMeta";
import {
  buildGoogleStartUrl,
  formatVantsAuthError,
  shouldUseVantsIdentity,
} from "./vantsIdentity";

const DOMAIN = (import.meta.env.VITE_AUTH0_DOMAIN as string) || "vants.eu.auth0.com";
const CLIENT_ID = (import.meta.env.VITE_AUTH0_CLIENT_ID as string) || "oaOmNizh7HrASWfmfM29bN284IMJvqPG";
const AUDIENCE = (import.meta.env.VITE_AUTH0_AUDIENCE as string) || "https://api.vants.app";
const AUTH0_ACTIVE = import.meta.env.VITE_AUTH_ENABLED === "1";
const HASH_ROUTER = import.meta.env.VITE_ROUTER !== "history";

const USE_VANTS_IDENTITY =
  typeof window !== "undefined" &&
  shouldUseVantsIdentity(window.location.hostname, import.meta.env.VITE_AUTH_ENABLED as string | undefined);

export type AuthStatus = "cargando" | "anonimo" | "autenticado" | "no_disponible" | "error";

interface VantsSessionToken {
  accessToken: string;
  expiresAt: number;
}

interface VantsRefreshResult {
  token: string;
  expiresAt: number;
  user: User;
}

let cachedVantsToken: VantsSessionToken | null = null;
let cachedVantsUser: User | null = null;
let activeVantsRefresh: Promise<VantsRefreshResult | null> | null = null;

async function requestVantsRefresh(): Promise<VantsRefreshResult | null> {
  if (activeVantsRefresh) return activeVantsRefresh;
  const run = async (): Promise<VantsRefreshResult | null> => {
    const execute = async (): Promise<VantsRefreshResult | null> => {
      try {
        const r = await fetch("/auth/refresh", {
          method: "POST",
          credentials: "include",
          headers: { accept: "application/json" },
        });
        if (!r.ok) {
          cachedVantsToken = null;
          cachedVantsUser = null;
          return null;
        }
        const d = (await r.json().catch(() => null)) as {
          ok?: boolean;
          access_token?: string;
          expires_in?: number;
          user?: { sub?: string; email?: string | null; name?: string | null; picture?: string | null };
        } | null;
        if (!d?.ok || !d.access_token || !d.user?.sub) {
          cachedVantsToken = null;
          cachedVantsUser = null;
          return null;
        }
        const ttlMs = Math.max(60, Number(d.expires_in) || 3600) * 1000;
        const expiresAt = Date.now() + ttlMs;
        const nextUser: User = {
          sub: d.user.sub,
          name: d.user.name || undefined,
          nickname: d.user.name || d.user.email?.split("@")[0] || "Jugador VANTS",
          email: d.user.email || undefined,
          picture: d.user.picture || undefined,
        };
        cachedVantsToken = { accessToken: d.access_token, expiresAt };
        cachedVantsUser = nextUser;
        return { token: d.access_token, expiresAt, user: nextUser };
      } catch {
        return null;
      }
    };
    const locks = (
      navigator as unknown as {
        locks?: { request: <T>(name: string, fn: () => Promise<T>) => Promise<T> };
      }
    ).locks;
    if (locks?.request) {
      return locks.request("vants-auth-refresh", execute);
    }
    return execute();
  };
  activeVantsRefresh = run().finally(() => {
    activeVantsRefresh = null;
  });
  return activeVantsRefresh;
}

function readAuthErrorFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  return formatVantsAuthError(params.get("auth_error"));
}

function currentAppPath(): string {
  if (typeof window === "undefined") return "/perfil";
  if (HASH_ROUTER) {
    return window.location.hash.replace(/^#/, "").split("?")[0] || "/";
  }
  return window.location.pathname || "/";
}

interface AuthCtx {
  status: AuthStatus;
  user: User | null;
  joinedAt: string | null;
  signingIn: boolean;
  authError: string | null;
  login: (opts?: { signup?: boolean; returnTo?: string; correo?: boolean }) => Promise<void>;
  refreshSession: () => Promise<boolean>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({
  status: "cargando",
  user: null,
  joinedAt: null,
  signingIn: false,
  authError: null,
  login: async () => {},
  refreshSession: async () => false,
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
  const [vantsUser, setVantsUser] = useState<User | null>(() =>
    USE_VANTS_IDENTITY && cachedVantsToken && cachedVantsToken.expiresAt - Date.now() > 60_000
      ? cachedVantsUser
      : null,
  );
  const [vantsReady, setVantsReady] = useState<boolean>(() =>
    !USE_VANTS_IDENTITY || Boolean(cachedVantsToken && cachedVantsToken.expiresAt - Date.now() > 60_000 && cachedVantsUser),
  );
  const [vantsSigningIn, setVantsSigningIn] = useState(false);
  const [vantsError, setVantsError] = useState<string | null>(() =>
    USE_VANTS_IDENTITY ? readAuthErrorFromUrl() : null,
  );
  const [auth0Client, setAuth0Client] = useState<Auth0Client | null>(null);
  const [auth0User, setAuth0User] = useState<User | null>(null);
  const [auth0Ready, setAuth0Ready] = useState<boolean>(!AUTH0_ACTIVE);

  // VANTS Identity first-party: restaura la sesión desde la cookie HttpOnly (/auth/refresh).
  useEffect(() => {
    if (!USE_VANTS_IDENTITY) return;
    let vivo = true;

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (url.searchParams.has("auth_error")) {
        url.searchParams.delete("auth_error");
        window.history.replaceState({}, "", url.pathname + url.search + url.hash);
      }
    }

    const vantsTokenProvider = async (): Promise<string | null> => {
      if (cachedVantsToken && cachedVantsToken.expiresAt - Date.now() > 60_000) {
        return cachedVantsToken.accessToken;
      }
      const refreshed = await requestVantsRefresh();
      if (!vivo) return refreshed ? refreshed.token : null;
      if (!refreshed) {
        setVantsUser(null);
        return null;
      }
      setVantsUser(refreshed.user);
      return refreshed.token;
    };

    if (cachedVantsToken && cachedVantsToken.expiresAt - Date.now() > 60_000 && cachedVantsUser) {
      setTokenProvider(vantsTokenProvider);
      setVantsUser(cachedVantsUser);
      setVantsReady(true);
      return () => {
        vivo = false;
      };
    }

    setTokenProvider(vantsTokenProvider);

    (async () => {
      const res = await requestVantsRefresh();
      if (!vivo) return;
      if (res?.user) {
        setVantsUser(res.user);
        setVantsError(null);
        setVantsReady(true);
        return;
      }
      setVantsUser(null);
      setVantsReady(true);
    })();

    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    if (!AUTH0_ACTIVE) return;
    let vivo = true;
    // Con VANTS Identity, Auth0 (~230 KB) solo es respaldo: se carga en reposo para no
    // retrasar la primera pintura. Si se vuelve del login de Auth0 (?code&state), se carga ya.
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    const vuelta = /[?&]code=/.test(window.location.search) && /[?&]state=/.test(window.location.search);
    const iniciar = async () => {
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
        // Si Auth0 falla, VANTS Identity / Firebase Google sigue operativo sin bloquear al usuario.
      } finally {
        if (vivo) setAuth0Ready(true);
      }
    };
    let idle: number | undefined;
    let espera: ReturnType<typeof setTimeout> | undefined;
    if (!USE_VANTS_IDENTITY || vuelta) void iniciar();
    else if (w.requestIdleCallback) idle = w.requestIdleCallback(() => void iniciar(), { timeout: 5000 });
    else espera = setTimeout(() => void iniciar(), 2500);
    return () => {
      vivo = false;
      if (idle !== undefined) w.cancelIdleCallback?.(idle);
      if (espera !== undefined) clearTimeout(espera);
    };
  }, []);

  // Proveedor de token para peticiones privadas: prioriza VANTS Identity RS256, luego Auth0 y Firebase.
  useEffect(() => {
    if (vantsUser) {
      setTokenProvider(async () => {
        if (cachedVantsToken && cachedVantsToken.expiresAt - Date.now() > 60_000) {
          return cachedVantsToken.accessToken;
        }
        const refreshed = await requestVantsRefresh();
        if (!refreshed) {
          setVantsUser(null);
          return null;
        }
        setVantsUser(refreshed.user);
        return refreshed.token;
      });
      return;
    }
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
    if (!USE_VANTS_IDENTITY || vantsReady) {
      setTokenProvider(null);
    }
  }, [vantsUser, vantsReady, auth0User, auth0Client, fbUser]);

  const unifiedUser = useMemo<User | null>(() => {
    if (vantsUser) return vantsUser;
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
  }, [vantsUser, fbUser, auth0User]);

  const joinedAt = useMemo<string | null>(() => {
    if (fbUser?.metadata?.creationTime) return fbUser.metadata.creationTime;
    const updated = (auth0User as any)?.created_at || (auth0User as any)?.updated_at;
    return typeof updated === "string" ? updated : null;
  }, [fbUser, auth0User]);

  const status: AuthStatus = useMemo(() => {
    if (unifiedUser) return "autenticado";
    if (USE_VANTS_IDENTITY) return vantsReady ? "anonimo" : "cargando";
    if (!fbReady || !auth0Ready) return "cargando";
    return "anonimo";
  }, [unifiedUser, vantsReady, fbReady, auth0Ready]);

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

  useEffect(() => {
    if (!USE_VANTS_IDENTITY || typeof window === "undefined") return;
    const onPageShow = () => setVantsSigningIn(false);
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const effectiveSigningIn = USE_VANTS_IDENTITY ? vantsSigningIn : signingIn;
  const effectiveAuthError = USE_VANTS_IDENTITY ? vantsError : authError;

  const value = useMemo<AuthCtx>(
    () => ({
      status,
      user: unifiedUser,
      joinedAt,
      signingIn: effectiveSigningIn,
      authError: effectiveAuthError,
      login: async (opts) => {
        // Acceso explícito con correo: Auth0 Universal Login (si está activo).
        if (opts?.correo && auth0Client) {
          await auth0Client.loginWithRedirect({
            authorizationParams: {
              connection: "Username-Password-Authentication",
              ...(opts.signup ? { screen_hint: "signup" } : {}),
            },
            appState: { returnTo: opts.returnTo || currentAppPath() },
          });
          return;
        }
        if (USE_VANTS_IDENTITY) {
          setVantsError(null);
          setVantsSigningIn(true);
          const targetUrl = buildGoogleStartUrl(opts?.returnTo || currentAppPath());
          try {
            const sw = navigator.serviceWorker;
            if (sw?.getRegistrations) {
              await Promise.race([
                sw.getRegistrations().then((regs) =>
                  Promise.all(regs.map((r) => r.update().catch(() => {}))),
                ),
                new Promise((resolve) => setTimeout(resolve, 400)),
              ]);
            }
          } catch {
            // Continuar directamente hacia /auth/google/start
          }
          window.location.assign(targetUrl);
          return;
        }
        await signInWithGoogle();
      },
      refreshSession: async () => {
        if (!USE_VANTS_IDENTITY) return Boolean(unifiedUser);
        cachedVantsToken = null;
        const res = await requestVantsRefresh();
        if (res?.user) {
          setVantsUser(res.user);
          setVantsError(null);
          setVantsReady(true);
          qc.invalidateQueries();
          return true;
        }
        return false;
      },
      logout: async () => {
        cachedVantsToken = null;
        cachedVantsUser = null;
        setVantsUser(null);
        setTokenProvider(null);
        if (USE_VANTS_IDENTITY) {
          await fetch("/auth/logout", {
            method: "POST",
            credentials: "include",
            headers: { accept: "application/json" },
          }).catch(() => null);
        }
        if (fbUser) {
          await fbSignOut();
        }
        if (auth0Client && auth0User) {
          setAuth0User(null);
          await auth0Client.logout({ logoutParams: { returnTo: window.location.origin + "/" } });
        }
        qc.clear();
      },
    }),
    [
      status,
      unifiedUser,
      joinedAt,
      effectiveSigningIn,
      effectiveAuthError,
      signInWithGoogle,
      fbUser,
      fbSignOut,
      auth0Client,
      auth0User,
      qc,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
export const AUTH_ENABLED = true;
export const AUTH0_DOMAIN = DOMAIN;
export const AUTH0_CLIENT_ID = CLIENT_ID;
/** Auth0 Universal Login activo: habilita el acceso con correo y contraseña. */
export const AUTH_CORREO_DISPONIBLE = AUTH0_ACTIVE;
