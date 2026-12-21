export function usernameError(value) {
  return /^[A-Za-z0-9_]{3,30}$/.test(value)
    ? ""
    : "Koristi 3–30 slova A–Z, znamenki ili podvlaka (_).";
}
export function passwordError(value) {
  return value.length >= 10 &&
    value.length <= 72 &&
    new TextEncoder().encode(value).length <= 72
    ? ""
    : "Lozinka mora imati najmanje 10 znakova i najviše 72 UTF-8 bajta.";
}
export function safeNext(path) {
  return /^\/scan\/[a-zA-Z0-9-]+$/.test(path || "") ? path : "/";
}
/** Token iz QR koda ili zalijepljene poveznice; null ako to nije /scan/ poveznica. */
export function scanToken(text) {
  try {
    const { pathname } = new URL(
      String(text).trim(),
      "https://unpinned.invalid",
    );
    return pathname.match(/^\/scan\/([a-zA-Z0-9-]{1,64})$/)?.[1] || null;
  } catch {
    return null;
  }
}
