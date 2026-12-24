const MAX_ERROR_LENGTH = 2000;

const SECRET_QUERY_OR_PAIR_RE =
  /(\b(?:access_token|refresh_token|client_secret|api_key|apikey|token|secret|password|passwd)["']?\s*[:=]\s*["']?)[^"'\s,&;}\]]+/gi;
const BEARER_RE = /\bBearer\s+\S+/gi;
const URL_USERINFO_RE = /(https?:\/\/)[^/\s:@]+:[^/\s@]+@/gi;

export function redactErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const redacted = raw
    .replace(BEARER_RE, "Bearer [redacted]")
    .replace(URL_USERINFO_RE, "$1[redacted]@")
    .replace(SECRET_QUERY_OR_PAIR_RE, "$1[redacted]");
  return redacted.length > MAX_ERROR_LENGTH
    ? `${redacted.slice(0, MAX_ERROR_LENGTH - 3)}...`
    : redacted;
}
