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
