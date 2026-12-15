import type { AuthStatus } from "./auth";

export const LOGIN_PROMPT_STORAGE_KEY = "vants_login_prompt_dismissed";

const EXEMPT_PATHS = new Set([
  "/",
  "/entrar",
  "/registro",
  "/recuperar",
  "/privacidad",
  "/terminos",
  "/eula",
]);

export interface LoginPromptCheck {
  authStatus: AuthStatus;
  firebaseSignedIn: boolean;
  firebaseReady: boolean;
  path: string;
  dismissed: boolean;
}

/**
 * Determina si se debe mostrar el apartado de inicio de sesión inmediato
 * al entrar a la web.
 */
export function shouldShowLoginPrompt(input: LoginPromptCheck): boolean {
  if (input.dismissed) return false;
  if (input.authStatus === "cargando" || input.authStatus === "autenticado") return false;
  if (input.firebaseSignedIn) return false;
  if (!input.firebaseReady) return false;

  const cleanPath = (input.path || "/").split("?")[0].replace(/\/+$/, "") || "/";
  if (EXEMPT_PATHS.has(cleanPath)) return false;

  return true;
}
