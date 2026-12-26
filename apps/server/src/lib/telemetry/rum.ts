/** Valid Subresource Integrity hash format (sha256, sha384, or sha512 with base64 digest). */
export const SRI_INTEGRITY_PATTERN = /^sha(256|384|512)-[A-Za-z0-9+/=]+$/;

/** Matches any whitespace or ASCII control character. */
const UNSAFE_CHARS_PATTERN = /[\s\x00-\x1f\x7f]/;

export interface CustomRumScriptConfig {
  url: string;
  hostname: string;
  integrity?: string;
}

export interface CustomRumStatus {
  configured: boolean;
  hostname: string | null;
}

/**
 * Strictly validates CUSTOM_RUM_SCRIPT_URL:
 * - Must be a valid https:// URL
 * - Rejects http:, javascript:, data:, relative paths, whitespace/control chars,
 *   embedded credentials, and malformed URLs
 */
export function validateCustomRumScriptUrl(raw: string | undefined | null): string | null {
  if (!raw || UNSAFE_CHARS_PATTERN.test(raw)) return null;

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:") return null;
  if (!parsed.hostname) return null;
  if (parsed.username || parsed.password) return null;

  return parsed.href;
}

/**
 * Validates an optional Subresource Integrity hash for CUSTOM_RUM_SCRIPT_INTEGRITY.
 */
export function validateCustomRumScriptIntegrity(raw: string | undefined | null): string | null {
  if (!raw || !SRI_INTEGRITY_PATTERN.test(raw)) return null;
  return raw;
}

export interface CustomRumEnv {
  CUSTOM_RUM_SCRIPT_URL?: string;
  CUSTOM_RUM_SCRIPT_INTEGRITY?: string;
}

/**
 * Reads and validates the env-var-only custom browser RUM script configuration.
 * Logs a safe warning (never echoing the raw URL or token) if a value is invalid.
 */
export function getCustomRumScriptConfig(
  env: CustomRumEnv & Record<string, string | undefined> = process.env,
): CustomRumScriptConfig | null {
  const rawUrl = env.CUSTOM_RUM_SCRIPT_URL;
  if (!rawUrl) return null;

  const url = validateCustomRumScriptUrl(rawUrl);
  if (!url) {
    console.warn(
      "[telemetry] Ignoring invalid CUSTOM_RUM_SCRIPT_URL: must be a valid https:// URL without whitespace, control characters, or embedded credentials",
    );
    return null;
  }

  const hostname = new URL(url).hostname;
  const rawIntegrity = env.CUSTOM_RUM_SCRIPT_INTEGRITY;
  let integrity: string | undefined;

  if (rawIntegrity) {
    const validIntegrity = validateCustomRumScriptIntegrity(rawIntegrity);
    if (validIntegrity) {
      integrity = validIntegrity;
    } else {
      console.warn(
        "[telemetry] Ignoring invalid CUSTOM_RUM_SCRIPT_INTEGRITY: expected sha256-, sha384-, or sha512- base64 SRI hash",
      );
    }
  }

  return integrity ? { url, hostname, integrity } : { url, hostname };
}

/**
 * Safe summary for the Settings UI — exposes only whether a valid custom script
 * is configured and its hostname (never query strings, paths, tokens, or integrity hashes).
 */
export function getCustomRumStatus(
  env: CustomRumEnv & Record<string, string | undefined> = process.env,
): CustomRumStatus {
  const config = getCustomRumScriptConfig(env);
  if (!config) return { configured: false, hostname: null };
  return { configured: true, hostname: config.hostname };
}
