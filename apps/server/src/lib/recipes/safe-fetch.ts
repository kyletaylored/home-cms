import * as dns from "node:dns/promises";
import * as http from "node:http";
import * as https from "node:https";
import * as net from "node:net";
import type { LookupAddress, LookupOptions } from "node:dns";

export const DEFAULT_MAX_REDIRECTS = 5;
export const DEFAULT_MAX_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MB
export const DEFAULT_FETCH_TIMEOUT_MS = 10_000; // 10 seconds
export const MAX_URL_LENGTH = 2048;

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);
const ALLOWED_CONTENT_TYPES = new Set(["text/html", "application/xhtml+xml"]);
const REDIRECT_STATUS_CODES = new Set([301, 302, 303, 307, 308]);

export type SafeFetchErrorCode =
  | "INVALID_URL"
  | "BLOCKED_URL"
  | "TOO_MANY_REDIRECTS"
  | "UNSUPPORTED_CONTENT_TYPE"
  | "RESPONSE_TOO_LARGE"
  | "TIMEOUT"
  | "UPSTREAM_ERROR"
  | "NETWORK_ERROR";

// All messages are static literals so internal DNS, IP, socket, or upstream
// error details are never leaked to callers.
export const SAFE_FETCH_MESSAGES: Record<SafeFetchErrorCode, string> = {
  INVALID_URL: "Please enter a valid web address",
  BLOCKED_URL: "That web address is not allowed",
  TOO_MANY_REDIRECTS: "The page redirected too many times",
  UNSUPPORTED_CONTENT_TYPE: "The address did not return an HTML page",
  RESPONSE_TOO_LARGE: "The page is too large to import",
  TIMEOUT: "The page took too long to respond",
  UPSTREAM_ERROR: "The website returned an error",
  NETWORK_ERROR: "Could not reach that web address",
};

export class SafeFetchError extends Error {
  readonly code: SafeFetchErrorCode;

  constructor(code: SafeFetchErrorCode) {
    super(SAFE_FETCH_MESSAGES[code]);
    this.name = "SafeFetchError";
    this.code = code;
  }
}

export interface ResolvedAddress {
  address: string;
  family: 4 | 6;
}

export type LookupFn = (
  hostname: string,
  options: { all: true; verbatim: true },
) => Promise<LookupAddress[]>;

export type RequestFn = (
  options: http.RequestOptions | https.RequestOptions,
  callback: (res: http.IncomingMessage) => void,
) => http.ClientRequest;

export interface SafeFetchOptions {
  maxRedirects?: number;
  maxBytes?: number;
  timeoutMs?: number;
  lookup?: LookupFn;
  httpRequest?: RequestFn;
  httpsRequest?: RequestFn;
}

export interface SafeFetchResult {
  html: string;
  finalUrl: string;
  contentType: string;
}

function unbracketIpv6(hostname: string): string {
  if (hostname.startsWith("[") && hostname.endsWith("]")) {
    return hostname.slice(1, -1);
  }
  return hostname;
}

function isBlockedHostname(hostname: string): boolean {
  const normalized = unbracketIpv6(hostname).toLowerCase().replace(/\.+$/, "");
  if (!normalized) return true;
  if (
    normalized === "localhost" ||
    normalized.endsWith(".localhost") ||
    normalized === "localhost.localdomain" ||
    normalized.endsWith(".local") ||
    normalized.endsWith(".internal") ||
    normalized === "metadata"
  ) {
    return true;
  }
  return false;
}

function parseIpv4Bytes(ip: string): [number, number, number, number] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const bytes: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    if (part.length > 1 && part.startsWith("0")) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    bytes.push(n);
  }
  return [bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!];
}

function isBlockedIpv4Bytes(bytes: [number, number, number, number]): boolean {
  const [a, b, c] = bytes;
  if (a === 0) return true; // 0.0.0.0/8 (unspecified / "this network")
  if (a === 10) return true; // 10.0.0.0/8 (RFC 1918 private)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC 1918 private)
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24 (IETF protocol assignments)
  if (a === 192 && b === 0 && c === 2) return true; // 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 88 && c === 99) return true; // 192.88.99.0/24 (6to4 relay anycast)
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC 1918 private)
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 (benchmarking)
  if (a === 198 && b === 51 && c === 100) return true; // 198.51.100.0/24 (TEST-NET-2)
  if (a === 203 && b === 0 && c === 113) return true; // 203.0.113.0/24 (TEST-NET-3)
  if (a >= 224) return true; // 224.0.0.0/4 (multicast) & 240.0.0.0/4 (reserved + broadcast)
  return false;
}

function parseIpv6Bytes(raw: string): Uint8Array | null {
  if (raw.includes("%")) return null; // Reject zone identifiers
  const lower = raw.toLowerCase();

  const halves = lower.split("::");
  if (halves.length > 2) return null;

  const parseGroups = (part: string): number[] | null => {
    if (!part) return [];
    const tokens = part.split(":");
    const groups: number[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i]!;
      if (token.includes(".")) {
        // Embedded dotted IPv4 is only valid as the final segment
        if (i !== tokens.length - 1) return null;
        const v4 = parseIpv4Bytes(token);
        if (!v4) return null;
        groups.push((v4[0] << 8) | v4[1], (v4[2] << 8) | v4[3]);
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(token)) return null;
        groups.push(parseInt(token, 16));
      }
    }
    return groups;
  };

  let groups: number[];
  if (halves.length === 2) {
    const left = parseGroups(halves[0]!);
    const right = parseGroups(halves[1]!);
    if (!left || !right) return null;
    const missing = 8 - left.length - right.length;
    if (missing < 1) return null;
    groups = [...left, ...new Array<number>(missing).fill(0), ...right];
  } else {
    const parsed = parseGroups(lower);
    if (!parsed || parsed.length !== 8) return null;
    groups = parsed;
  }

  if (groups.length !== 8) return null;
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 8; i++) {
    bytes[i * 2] = (groups[i]! >> 8) & 0xff;
    bytes[i * 2 + 1] = groups[i]! & 0xff;
  }
  return bytes;
}

function isBlockedIpv6Bytes(bytes: Uint8Array): boolean {
  const isAllZeroPrefix = (count: number) => {
    for (let i = 0; i < count; i++) {
      if (bytes[i] !== 0) return false;
    }
    return true;
  };

  // ::/128 (unspecified) and ::1/128 (loopback)
  if (isAllZeroPrefix(15) && (bytes[15] === 0 || bytes[15] === 1)) return true;

  // ::/96 (deprecated IPv4-compatible IPv6)
  if (isAllZeroPrefix(12)) return true;

  // ::ffff:0:0/96 (IPv4-mapped IPv6) — check embedded IPv4 address
  if (isAllZeroPrefix(10) && bytes[10] === 0xff && bytes[11] === 0xff) {
    return isBlockedIpv4Bytes([bytes[12]!, bytes[13]!, bytes[14]!, bytes[15]!]);
  }

  // ::ffff:0:0:0/96 (SIIT IPv4-translated)
  if (isAllZeroPrefix(8) && bytes[8] === 0xff && bytes[9] === 0xff && bytes[10] === 0 && bytes[11] === 0) {
    return true;
  }

  // 64:ff9b::/96 (NAT64 well-known) and 64:ff9b:1::/48 (NAT64 local-use)
  if (bytes[0] === 0x00 && bytes[1] === 0x64 && bytes[2] === 0xff && bytes[3] === 0x9b) {
    return true;
  }

  // 100::/64 (discard-only)
  if (bytes[0] === 0x01 && bytes[1] === 0x00 && bytes.slice(2, 8).every((b) => b === 0)) {
    return true;
  }

  // 2001::/32 (Teredo), 2001:db8::/32 (documentation), 2001:2::/48 (benchmarking),
  // 2001:10::/28 (ORCHID), 2001:20::/28 (ORCHIDv2), 2001:30::/28 (Drone Remote ID)
  if (bytes[0] === 0x20 && bytes[1] === 0x01) {
    if (bytes[2] === 0x00 && bytes[3] === 0x00) return true;
    if (bytes[2] === 0x0d && bytes[3] === 0xb8) return true;
    if (bytes[2] === 0x00 && bytes[3] === 0x02 && bytes[4] === 0x00 && bytes[5] === 0x00) return true;
    if (bytes[2] === 0x00) {
      const nibble = bytes[3]! & 0xf0;
      if (nibble === 0x10 || nibble === 0x20 || nibble === 0x30) return true;
    }
  }

  // 2002::/16 (6to4 — can embed arbitrary private IPv4 addresses)
  if (bytes[0] === 0x20 && bytes[1] === 0x02) return true;

  // fc00::/7 (unique local addresses fc00:: - fdff::)
  if ((bytes[0]! & 0xfe) === 0xfc) return true;

  // fe80::/10 (link-local) and fec0::/10 (deprecated site-local)
  if (bytes[0] === 0xfe && (bytes[1]! & 0xc0) === 0x80) return true;
  if (bytes[0] === 0xfe && (bytes[1]! & 0xc0) === 0xc0) return true;

  // ff00::/8 (multicast)
  if (bytes[0] === 0xff) return true;

  return false;
}

/**
 * Returns true if the given IP string is private, loopback, link-local, CGNAT,
 * multicast, unspecified, reserved, or unparseable (fail-closed).
 */
export function isBlockedIp(rawIp: string): boolean {
  const ip = unbracketIpv6(rawIp.trim());
  const family = net.isIP(ip);
  if (family === 4) {
    const bytes = parseIpv4Bytes(ip);
    return !bytes || isBlockedIpv4Bytes(bytes);
  }
  if (family === 6) {
    const bytes = parseIpv6Bytes(ip);
    return !bytes || isBlockedIpv6Bytes(bytes);
  }
  return true;
}

export function parseAndValidateUrl(rawUrl: string): URL {
  if (typeof rawUrl !== "string") throw new SafeFetchError("INVALID_URL");
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) {
    throw new SafeFetchError("INVALID_URL");
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new SafeFetchError("INVALID_URL");
  }

  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new SafeFetchError("BLOCKED_URL");
  }

  if (parsed.username !== "" || parsed.password !== "") {
    throw new SafeFetchError("BLOCKED_URL");
  }

  if (parsed.port !== "" && parsed.port !== "80" && parsed.port !== "443") {
    throw new SafeFetchError("BLOCKED_URL");
  }

  const host = unbracketIpv6(parsed.hostname);
  if (!host || host.includes("%")) {
    throw new SafeFetchError("BLOCKED_URL");
  }

  if (isBlockedHostname(host)) {
    throw new SafeFetchError("BLOCKED_URL");
  }

  if (net.isIP(host) !== 0 && isBlockedIp(host)) {
    throw new SafeFetchError("BLOCKED_URL");
  }

  return parsed;
}

const defaultLookup: LookupFn = (hostname, options) => dns.lookup(hostname, options);

export async function resolveAndValidateHost(
  hostname: string,
  lookupFn: LookupFn = defaultLookup,
): Promise<ResolvedAddress> {
  const host = unbracketIpv6(hostname);
  if (!host || host.includes("%") || isBlockedHostname(host)) {
    throw new SafeFetchError("BLOCKED_URL");
  }

  const literalFamily = net.isIP(host);
  if (literalFamily === 4 || literalFamily === 6) {
    if (isBlockedIp(host)) {
      throw new SafeFetchError("BLOCKED_URL");
    }
    return { address: host, family: literalFamily };
  }

  let addresses: LookupAddress[];
  try {
    addresses = await lookupFn(host, { all: true, verbatim: true });
  } catch {
    throw new SafeFetchError("NETWORK_ERROR");
  }

  if (!Array.isArray(addresses) || addresses.length === 0) {
    throw new SafeFetchError("NETWORK_ERROR");
  }

  // Reject the host if ANY resolved record points to a non-public IP.
  for (const entry of addresses) {
    if (isBlockedIp(entry.address)) {
      throw new SafeFetchError("BLOCKED_URL");
    }
  }

  const first = addresses[0]!;
  const family = net.isIP(first.address);
  if (family !== 4 && family !== 6) {
    throw new SafeFetchError("BLOCKED_URL");
  }

  return { address: first.address, family };
}

/**
 * Returns a Node `lookup` function pinned strictly to a pre-validated IP so
 * DNS rebinding between validation and socket connect cannot bypass SSRF checks.
 */
export function createPinnedLookup(resolved: ResolvedAddress) {
  return (
    _hostname: string,
    options: LookupOptions | ((err: NodeJS.ErrnoException | null, address: string, family: number) => void),
    callback?: (err: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void,
  ): void => {
    if (typeof options === "function") {
      options(null, resolved.address, resolved.family);
      return;
    }
    if (!callback) return;
    if (options && options.all) {
      callback(null, [{ address: resolved.address, family: resolved.family }]);
    } else {
      callback(null, resolved.address, resolved.family);
    }
  };
}

function parseMediaType(contentTypeHeader: string | string[] | undefined): string {
  const raw = Array.isArray(contentTypeHeader) ? contentTypeHeader[0] : contentTypeHeader;
  if (!raw) return "";
  return raw.split(";", 1)[0]!.trim().toLowerCase();
}

function parseCharset(contentTypeHeader: string | string[] | undefined): BufferEncoding {
  const raw = Array.isArray(contentTypeHeader) ? contentTypeHeader[0] : contentTypeHeader;
  if (!raw) return "utf8";
  const match = raw.match(/charset\s*=\s*"?([a-zA-Z0-9_-]+)"?/i);
  const charset = match?.[1]?.toLowerCase();
  if (charset === "latin1" || charset === "iso-8859-1") return "latin1";
  return "utf8";
}

interface SingleFetchOutcome {
  kind: "redirect" | "html";
  location?: string;
  html?: string;
  contentType?: string;
}

function fetchOnce(
  url: URL,
  resolved: ResolvedAddress,
  remainingMs: number,
  maxBytes: number,
  requestFn: RequestFn,
): Promise<SingleFetchOutcome> {
  return new Promise((resolve, reject) => {
    if (remainingMs <= 0) {
      reject(new SafeFetchError("TIMEOUT"));
      return;
    }

    const isHttps = url.protocol === "https:";
    const hostWithoutBrackets = unbracketIpv6(url.hostname);
    const port = url.port ? Number(url.port) : isHttps ? 443 : 80;
    const isIpLiteral = net.isIP(hostWithoutBrackets) !== 0;

    let settled = false;
    let req: http.ClientRequest | undefined;
    let activeRes: http.IncomingMessage | undefined;

    const finishReject = (error: SafeFetchError) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      activeRes?.destroy();
      req?.destroy();
      reject(error);
    };

    const finishResolve = (outcome: SingleFetchOutcome) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(outcome);
    };

    const timer = setTimeout(() => {
      finishReject(new SafeFetchError("TIMEOUT"));
    }, remainingMs);

    const requestOptions: https.RequestOptions = {
      protocol: url.protocol,
      hostname: hostWithoutBrackets,
      port,
      path: `${url.pathname}${url.search}`,
      method: "GET",
      agent: false,
      lookup: createPinnedLookup(resolved),
      headers: {
        Host: url.host,
        "User-Agent": "HomeCMS-RecipeImporter/1.0",
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1",
        "Accept-Encoding": "identity",
      },
      ...(isHttps && !isIpLiteral ? { servername: hostWithoutBrackets } : {}),
    };

    try {
      req = requestFn(requestOptions, (res) => {
        activeRes = res;
        const status = res.statusCode ?? 0;

        if (REDIRECT_STATUS_CODES.has(status)) {
          const locationHeader = res.headers.location;
          const location = Array.isArray(locationHeader) ? locationHeader[0] : locationHeader;
          res.destroy();
          if (!location) {
            finishReject(new SafeFetchError("UPSTREAM_ERROR"));
            return;
          }
          finishResolve({ kind: "redirect", location });
          return;
        }

        if (status < 200 || status >= 300) {
          res.destroy();
          finishReject(new SafeFetchError("UPSTREAM_ERROR"));
          return;
        }

        const contentEncodingHeader = res.headers["content-encoding"];
        const contentEncoding = (
          Array.isArray(contentEncodingHeader) ? contentEncodingHeader[0] : contentEncodingHeader
        )
          ?.trim()
          .toLowerCase();
        if (contentEncoding && contentEncoding !== "identity") {
          res.destroy();
          finishReject(new SafeFetchError("UPSTREAM_ERROR"));
          return;
        }

        const mediaType = parseMediaType(res.headers["content-type"]);
        if (!ALLOWED_CONTENT_TYPES.has(mediaType)) {
          res.destroy();
          finishReject(new SafeFetchError("UNSUPPORTED_CONTENT_TYPE"));
          return;
        }

        const contentLengthHeader = res.headers["content-length"];
        const contentLengthRaw = Array.isArray(contentLengthHeader)
          ? contentLengthHeader[0]
          : contentLengthHeader;
        if (contentLengthRaw) {
          const declaredLength = Number(contentLengthRaw);
          if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
            res.destroy();
            finishReject(new SafeFetchError("RESPONSE_TOO_LARGE"));
            return;
          }
        }

        const chunks: Buffer[] = [];
        let totalBytes = 0;

        res.on("data", (chunk: Buffer | string) => {
          if (settled) return;
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          totalBytes += buf.length;
          if (totalBytes > maxBytes) {
            res.destroy();
            finishReject(new SafeFetchError("RESPONSE_TOO_LARGE"));
            return;
          }
          chunks.push(buf);
        });

        res.on("end", () => {
          if (settled) return;
          const encoding = parseCharset(res.headers["content-type"]);
          const html = Buffer.concat(chunks).toString(encoding);
          finishResolve({ kind: "html", html, contentType: mediaType });
        });

        res.on("error", () => {
          finishReject(new SafeFetchError("NETWORK_ERROR"));
        });
      });

      req.on("error", () => {
        finishReject(new SafeFetchError("NETWORK_ERROR"));
      });

      req.end();
    } catch {
      finishReject(new SafeFetchError("NETWORK_ERROR"));
    }
  });
}

async function withTimeout<T>(promise: Promise<T>, remainingMs: number): Promise<T> {
  if (remainingMs <= 0) {
    throw new SafeFetchError("TIMEOUT");
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new SafeFetchError("TIMEOUT")), remainingMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/**
 * Fetches an HTML document from a user-supplied URL with strict SSRF defense:
 * - http/https only, ports 80/443 only, no credentials
 * - DNS lookup bounded by the deadline and validated against all private/local/reserved IPv4 & IPv6 ranges
 * - resolved IP pinned into the socket lookup (with agent: false) to block DNS rebinding
 * - manual redirect following with full re-validation on every hop
 * - strict total timeout, identity content-encoding, HTML content-type check, and streaming byte cap
 */
export async function safeFetchHtml(
  rawUrl: string,
  options: SafeFetchOptions = {},
): Promise<SafeFetchResult> {
  const maxRedirects = options.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
  const timeoutMs = options.timeoutMs ?? DEFAULT_FETCH_TIMEOUT_MS;
  const lookupFn = options.lookup ?? defaultLookup;
  const httpRequest: RequestFn = options.httpRequest ?? http.request;
  const httpsRequest: RequestFn = options.httpsRequest ?? https.request;

  const deadline = Date.now() + timeoutMs;
  let currentUrl = rawUrl;

  for (let redirects = 0; redirects <= maxRedirects; redirects++) {
    const parsedUrl = parseAndValidateUrl(currentUrl);
    const resolved = await withTimeout(
      resolveAndValidateHost(parsedUrl.hostname, lookupFn),
      deadline - Date.now(),
    );
    const remainingMs = deadline - Date.now();
    const requestFn = parsedUrl.protocol === "https:" ? httpsRequest : httpRequest;

    const outcome = await fetchOnce(parsedUrl, resolved, remainingMs, maxBytes, requestFn);
    if (outcome.kind === "html") {
      return {
        html: outcome.html ?? "",
        finalUrl: parsedUrl.toString(),
        contentType: outcome.contentType ?? "text/html",
      };
    }

    if (redirects >= maxRedirects) {
      throw new SafeFetchError("TOO_MANY_REDIRECTS");
    }

    try {
      currentUrl = new URL(outcome.location!, parsedUrl).toString();
    } catch {
      throw new SafeFetchError("INVALID_URL");
    }
  }

  throw new SafeFetchError("TOO_MANY_REDIRECTS");
}
