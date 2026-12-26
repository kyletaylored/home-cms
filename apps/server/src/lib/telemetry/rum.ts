// An optional script for browser monitoring (RUM) from any vendor, loaded on every page. It can only be set with
// environment variables on the server, never in Settings: a script that an admin could paste into the web UI would let
// one stolen admin session run code on every household device.

/** One hash of the right length for its algorithm, as `integrity` expects it. */
const INTEGRITY_PATTERN = /^(sha256-[A-Za-z0-9+/]{43}=|sha384-[A-Za-z0-9+/]{64}|sha512-[A-Za-z0-9+/]{86}==)$/;

// eslint-disable-next-line no-control-regex
const UNSAFE_CHARS_PATTERN = /[\s\x00-\x1f\x7f]/;

export interface CustomRumScript {
  url: string;
  hostname: string;
  integrity?: string;
}

/** What Settings shows. Only the host name: a path or query string can hold a token. */
export type CustomRumStatus =
  | { state: "off" }
  | { state: "on"; hostname: string }
  | { state: "invalid"; variable: "CUSTOM_RUM_SCRIPT_URL" | "CUSTOM_RUM_SCRIPT_INTEGRITY" };

type Env = Record<string, string | undefined>;

function parseScriptUrl(raw: string): URL | null {
  if (UNSAFE_CHARS_PATTERN.test(raw)) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  return url.protocol === "https:" && !url.username && !url.password ? url : null;
}

function readConfig(env: Env): { script: CustomRumScript | null; status: CustomRumStatus } {
  const rawUrl = env.CUSTOM_RUM_SCRIPT_URL;
  if (!rawUrl) return { script: null, status: { state: "off" } };

  const url = parseScriptUrl(rawUrl);
  if (!url) return { script: null, status: { state: "invalid", variable: "CUSTOM_RUM_SCRIPT_URL" } };

  const integrity = env.CUSTOM_RUM_SCRIPT_INTEGRITY;
  // Someone who sets a hash wants the script checked, so a hash with a typo must not mean "load it unchecked".
  if (integrity && !INTEGRITY_PATTERN.test(integrity)) {
    return { script: null, status: { state: "invalid", variable: "CUSTOM_RUM_SCRIPT_INTEGRITY" } };
  }
  return {
    script: { url: url.href, hostname: url.hostname, ...(integrity ? { integrity } : {}) },
    status: { state: "on", hostname: url.hostname },
  };
}

const WARNINGS = {
  CUSTOM_RUM_SCRIPT_URL:
    "[telemetry] The custom browser script is not loaded: CUSTOM_RUM_SCRIPT_URL must be an https:// address without spaces or a username and password",
  CUSTOM_RUM_SCRIPT_INTEGRITY:
    "[telemetry] The custom browser script is not loaded: CUSTOM_RUM_SCRIPT_INTEGRITY must be one complete sha256-, sha384- or sha512- hash",
} as const;

// The root layout asks on every request, so each problem is logged once per server start. The value itself is never
// logged, because it can hold a token.
const warned = new Set<string>();

/** The script to load on every page, or null when there is none or its settings are wrong. */
export function getCustomRumScript(env: Env = process.env): CustomRumScript | null {
  const { script, status } = readConfig(env);
  if (status.state === "invalid" && !warned.has(status.variable)) {
    warned.add(status.variable);
    console.warn(WARNINGS[status.variable]);
  }
  return script;
}

export function getCustomRumStatus(env: Env = process.env): CustomRumStatus {
  return readConfig(env).status;
}
