/**
 * Decides the `secure` flag for auth/kiosk cookies. Hard-coding `NODE_ENV === "production"` breaks LAN installs
 * served over plain http:// (the browser drops Secure cookies, so login silently fails).
 *
 * Order: COOKIE_SECURE env override, then the request scheme (`x-forwarded-proto` first, because reverse proxies
 * terminate TLS, then the request URL), then NEXTAUTH_URL's scheme, else false.
 */

export type CookieSecureSource = {
  headers?: { get(name: string): string | null };
  url?: string;
};

function schemeIsHttps(value: string): boolean | null {
  const v = value.trim().toLowerCase().replace(/:$/, "");
  if (v === "https") return true;
  if (v === "http") return false;
  return null;
}

export function resolveCookieSecure(source?: CookieSecureSource): boolean {
  const override = process.env.COOKIE_SECURE?.trim().toLowerCase();
  if (override === "true" || override === "1") return true;
  if (override === "false" || override === "0") return false;

  const forwarded = source?.headers?.get("x-forwarded-proto")?.split(",")[0];
  if (forwarded) {
    const parsed = schemeIsHttps(forwarded);
    if (parsed !== null) return parsed;
  }

  if (source?.url) {
    try {
      const parsed = schemeIsHttps(new URL(source.url).protocol);
      if (parsed !== null) return parsed;
    } catch {
      // fall through to NEXTAUTH_URL
    }
  }

  if (process.env.NEXTAUTH_URL) {
    try {
      return new URL(process.env.NEXTAUTH_URL).protocol === "https:";
    } catch {
      // fall through
    }
  }
  return false;
}

/** The one place cookie attributes are defined, so the login action, proxy, kiosk and OAuth session can't drift. */
export function cookieOptions(maxAge: number, source?: CookieSecureSource) {
  return {
    httpOnly: true as const,
    sameSite: "lax" as const,
    secure: resolveCookieSecure(source),
    path: "/",
    maxAge,
  };
}
