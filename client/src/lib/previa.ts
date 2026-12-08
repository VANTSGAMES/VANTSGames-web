/**
 * Solo en preview.vants.cc (VITE_PREVIEW_SIN_LOGIN=1 en web-preview.yml): las páginas privadas
 * y la barra completa se ven sin iniciar sesión, para revisar el diseño. Los datos de la cuenta
 * no se cargan porque no hay sesión. En producción esta constante es siempre false.
 */
export const PREVIA_SIN_LOGIN = import.meta.env.VITE_PREVIEW_SIN_LOGIN === "1";
