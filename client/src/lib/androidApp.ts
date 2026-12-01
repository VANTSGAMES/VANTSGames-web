/** VANTS Android: app nativa solo para Android (repo oficial feispla/App-Android). */
export const ANDROID_REPO = "https://github.com/feispla/App-Android";
/** Alias estable a la APK firmada de la última release. */
export const ANDROID_APK = ANDROID_REPO + "/releases/latest/download/VANTS-Android-release.apk";

/** ¿El navegador es de un dispositivo Android? (la APK solo sirve ahí). */
export function esAndroid(ua: string = typeof navigator !== "undefined" ? navigator.userAgent : ""): boolean {
  return /android/i.test(ua);
}
