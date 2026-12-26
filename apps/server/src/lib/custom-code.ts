import { getSetting } from "@/lib/db/settings";
import { SETTING_KEYS } from "@/lib/db/schema";

// Settings > Custom code: HTML that an admin adds to every page, for scripts and styles of their own.

/** Set by proxy.ts on page requests that load the custom code, because a layout can't see the page's address. */
export const CUSTOM_CODE_HEADER = "x-home-cms-custom-code";

/**
 * Pages that never load the code, so that an admin can always sign in and remove code that breaks the app. This is for
 * recovery and isn't a security boundary: a script that already runs stays when someone opens one of these from a link.
 */
const PAGES_WITHOUT_CODE = /^\/(login|setup|pair|settings|forgot-password|reset-password)(\/|$)/;

export function pageLoadsCustomCode(pathname: string): boolean {
  return !PAGES_WITHOUT_CODE.test(pathname);
}

/** DISABLE_CUSTOM_CODE=1 on the server turns the code off on every page and keeps what is saved. */
export function isCustomCodeDisabled(env: Record<string, string | undefined> = process.env): boolean {
  return ["1", "true"].includes(env.DISABLE_CUSTOM_CODE?.trim().toLowerCase() ?? "");
}

/**
 * The code for this request, or null when there is none to load. Only for people who are signed in and paired kitchen screens: pages such as "not
 * found" open without a login, and a snippet can hold keys or addresses that strangers on the network shouldn't see.
 */
export async function getCustomCode(
  requestHeaders: Headers,
  isSignedIn: () => Promise<boolean>,
): Promise<string | null> {
  if (requestHeaders.get(CUSTOM_CODE_HEADER) !== "1" || isCustomCodeDisabled()) return null;
  const code = await getSetting(SETTING_KEYS.CUSTOM_CODE);
  return code && (await isSignedIn()) ? code : null;
}
