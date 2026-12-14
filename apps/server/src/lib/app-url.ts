/**
 * The externally-visible base URL of this install, taken from configuration (NEXTAUTH_URL, the "exact URL the
 * family uses") and never from request headers, which an attacker controls (Host-header poisoning).
 * Returns it without a trailing slash, or null when unset/invalid.
 */
export function appBaseUrl(): string | null {
  const raw = process.env.NEXTAUTH_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return `${url.origin}${url.pathname}`.replace(/\/+$/, "");
  } catch {
    return null;
  }
}
