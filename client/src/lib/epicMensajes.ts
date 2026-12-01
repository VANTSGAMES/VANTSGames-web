/** Mensajes para los errores de vinculación con Epic Games (sin dependencias, probado en tests). */
const ERR_LINK: Record<string, string> = {
  epic_cancelado: "Cancelaste el inicio de sesión de Epic Games.",
  epic_state: "La autorización de Epic caducó. Inténtalo de nuevo.",
  epic_ya_vinculada: "Esa cuenta de Epic Games ya está vinculada a otro perfil de VANTS.",
  epic_sin_configurar: "La vinculación con Epic Games todavía no está activa en el servidor.",
};
export const mensajeEpic = (k: string) => {
  if (ERR_LINK[k]) return ERR_LINK[k];
  if (k.startsWith("intercambio_epic")) {
    // Formato: intercambio_epic_<status>_<errorCode> (p. ej. intercambio_epic_401_invalid_client)
    if (/corrective_action/.test(k)) {
      const accion = k.split("corrective_action_required_")[1] || "";
      const paso = /PRIVACY_POLICY/i.test(accion) ? "aceptar la política de privacidad actualizada"
        : /DATE_OF_BIRTH/i.test(accion) ? "indicar tu fecha de nacimiento"
        : /DISPLAY_NAME/i.test(accion) ? "elegir un nombre visible"
        : /EMAIL/i.test(accion) ? "verificar tu correo"
        : "completar un paso pendiente";
      return `Epic Games necesita que completes algo en tu cuenta antes de vincularla: ${paso}. Inicia sesión en epicgames.com/account, acepta lo que te pida y vuelve a pulsar «Vincular Epic».`;
    }
    if (/invalid_client|unauthorized_client/.test(k)) return "Epic rechazó las credenciales de la app (invalid_client): el Client Secret guardado no corresponde al Client ID. Genera un nuevo Client Secret en el Epic Developer Portal y avisa a la organización para actualizarlo en el servidor.";
    if (/redirect/.test(k)) return "Epic rechazó la URL de retorno (redirect_uri). En el Epic Developer Portal, la app debe tener registrada exactamente: https://int.vants.cc/epic/callback";
    if (k.includes("_400")) return "El código de autorización de Epic expiró o ya se usó (" + k + "). Cierra la pestaña de Epic y vuelve a intentarlo.";
    return "Epic rechazó la autorización (" + k + "). Revisa la app en el Epic Developer Portal.";
  }
  return "No se pudo vincular Epic Games (" + k + ").";
};

