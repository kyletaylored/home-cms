import * as SecureStore from "expo-secure-store";
import {
  apiPath,
  type ApiBody,
  type ApiData,
  type ApiRequest,
  type Method,
  type PathFor,
  type RequestArgs,
} from "./contract";

export const SECURE_STORE_KEYS = {
  SERVER_URL: "SERVER_URL",
  ACCESS_TOKEN: "ACCESS_TOKEN",
  REFRESH_TOKEN: "REFRESH_TOKEN",
} as const;

const TIMEOUT_MS = 5000;
// Longer, because giving up on a refresh the server did accept signs the app out.
const REFRESH_TIMEOUT_MS = 15000;

export class ApiOfflineError extends Error {
  constructor(
    message = "Server unreachable",
    /** After "timeout" or "bad-answer", the server may still have done what was asked. */
    readonly reason: "unreachable" | "timeout" | "bad-answer" = "unreachable",
  ) {
    super(message);
    this.name = "ApiOfflineError";
  }
}

export interface ApiEnvelope<T> {
  data: T | null;
  error: { code: string; message: string } | null;
}

async function getServerUrl(): Promise<string> {
  const url = await SecureStore.getItemAsync(SECURE_STORE_KEYS.SERVER_URL);
  if (!url) throw new ApiOfflineError("No server configured");
  return url.replace(/\/$/, "");
}

// The connect, login and refresh calls below use `fetch` directly, so their paths are checked here.
function unauthenticatedPath<M extends Method>(_method: M, path: PathFor<M>): string {
  return apiPath(path);
}

let onSignedOut: (() => void) | null = null;

/** Called when the server no longer accepts this device's session, for example after an admin signed it out. */
export function whenSignedOut(handler: () => void) {
  onSignedOut = handler;
}

let refreshing: Promise<boolean> | null = null;

/**
 * Replaces an expired access token. The server accepts a refresh token once, so requests that fail together
 * share one refresh. True means there is a different access token to try again with, false that the app is signed
 * out. Throws when the server can't answer, since the session may still be good.
 */
function refreshTokens(expired: string | null): Promise<boolean> {
  refreshing ??= requestTokens(expired).finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function requestTokens(expired: string | null): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REFRESH_TIMEOUT_MS);
  try {
    // Another request may have finished a refresh while this one was still waiting for its 401.
    const current = await SecureStore.getItemAsync(SECURE_STORE_KEYS.ACCESS_TOKEN);
    if (current && current !== expired) return true;

    const serverUrl = await getServerUrl();
    const refreshToken = await SecureStore.getItemAsync(SECURE_STORE_KEYS.REFRESH_TOKEN);
    if (!refreshToken) return false;

    const body: ApiBody<"post", "/auth/refresh"> = { refreshToken };
    const res = await fetch(serverUrl + unauthenticatedPath("post", "/auth/refresh"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (res.status >= 500) throw new ApiOfflineError();
    if (res.status === 401 && (await SecureStore.getItemAsync(SECURE_STORE_KEYS.REFRESH_TOKEN)) === refreshToken) {
      await SecureStore.deleteItemAsync(SECURE_STORE_KEYS.ACCESS_TOKEN);
      await SecureStore.deleteItemAsync(SECURE_STORE_KEYS.REFRESH_TOKEN);
      onSignedOut?.();
    }
    if (!res.ok) return false;

    const json: ApiEnvelope<ApiData<"post", "/auth/refresh">> = await res.json();
    if (!json.data) return false;

    // Someone may have disconnected or signed in again meanwhile; don't undo that.
    if ((await SecureStore.getItemAsync(SECURE_STORE_KEYS.REFRESH_TOKEN)) !== refreshToken) return false;

    await SecureStore.setItemAsync(SECURE_STORE_KEYS.ACCESS_TOKEN, json.data.accessToken);
    await SecureStore.setItemAsync(SECURE_STORE_KEYS.REFRESH_TOKEN, json.data.refreshToken);
    return true;
  } catch {
    throw new ApiOfflineError();
  } finally {
    clearTimeout(timeout);
  }
}

async function request<T>(
  method: Uppercase<Method>,
  path: string,
  body?: unknown,
  isRetry = false,
): Promise<ApiEnvelope<T>> {
  const serverUrl = await getServerUrl();
  const accessToken = await SecureStore.getItemAsync(SECURE_STORE_KEYS.ACCESS_TOKEN);

  const controller = new AbortController();
  let answered = false;
  // An AI provider takes far longer to answer than the server itself. iOS gives up after 60 seconds.
  const timeout = setTimeout(() => controller.abort(), path.startsWith("/api/ai/") ? 55_000 : TIMEOUT_MS);

  try {
    const res = await fetch(`${serverUrl}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    answered = true;

    if (res.status === 401 && !isRetry) {
      const refreshed = await refreshTokens(accessToken);
      if (refreshed) return request<T>(method, path, body, true);
    }

    return (await res.json()) as ApiEnvelope<T>;
  } catch (e) {
    if (e instanceof ApiOfflineError) throw e; // the token refresh couldn't reach the server
    // Not told by the error: its name differs between versions of `fetch`.
    if (controller.signal.aborted) {
      throw new ApiOfflineError("Request timed out", "timeout");
    }
    throw answered ? new ApiOfflineError("Unreadable answer", "bad-answer") : new ApiOfflineError();
  } finally {
    clearTimeout(timeout);
  }
}

function call<M extends Method>(method: M) {
  return <P extends PathFor<M>>(path: P, ...[init]: RequestArgs<ApiRequest<M, P>>) =>
    request<ApiData<M, P>>(
      method.toUpperCase() as Uppercase<M>,
      apiPath(path, init),
      init?.body,
    );
}

/**
 * Calls an operation in the OpenAPI spec, by its path there (without `/api`):
 * `apiClient.post("/recipes/{id}/ratings", { path: { id }, body: { … } })`.
 * The parameters, body and response types all come from the spec.
 */
export const apiClient = {
  get: call("get"),
  post: call("post"),
  put: call("put"),
  patch: call("patch"),
  delete: call("delete"),
};

// Used by the connect screen to verify a candidate server URL before it's
// been saved to secure storage (and thus before apiClient can be used).
export async function checkServerHealth(candidateUrl: string): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(candidateUrl.replace(/\/$/, "") + unauthenticatedPath("get", "/health"), {
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

export async function loginToServer(
  candidateUrl: string,
  username: string,
  password: string,
): Promise<{ success: true } | { success: false; error: "unreachable" | "invalid_credentials" }> {
  const baseUrl = candidateUrl.replace(/\/$/, "");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const body: ApiBody<"post", "/auth/login"> = { username, password };
    const res = await fetch(baseUrl + unauthenticatedPath("post", "/auth/login"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (res.status === 401) return { success: false, error: "invalid_credentials" };
    if (!res.ok) return { success: false, error: "unreachable" };

    const json: ApiEnvelope<ApiData<"post", "/auth/login">> = await res.json();
    if (!json.data) return { success: false, error: "invalid_credentials" };

    await SecureStore.setItemAsync(SECURE_STORE_KEYS.SERVER_URL, baseUrl);
    await SecureStore.setItemAsync(SECURE_STORE_KEYS.ACCESS_TOKEN, json.data.accessToken);
    await SecureStore.setItemAsync(SECURE_STORE_KEYS.REFRESH_TOKEN, json.data.refreshToken);
    return { success: true };
  } catch {
    return { success: false, error: "unreachable" };
  } finally {
    clearTimeout(timeout);
  }
}
