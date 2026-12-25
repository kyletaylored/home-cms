import * as SecureStore from "expo-secure-store";
import { apiClient, checkServerHealth, loginToServer, ApiOfflineError, SECURE_STORE_KEYS } from "../client";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const mockFetch = jest.fn();
globalThis.fetch = mockFetch as unknown as typeof fetch;

describe("checkServerHealth", () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });

  it("returns true when the server responds ok", async () => {
    mockFetch.mockResolvedValueOnce({ ok: true });
    const result = await checkServerHealth("http://192.168.1.100:3000");
    expect(result).toBe(true);
    expect(mockFetch).toHaveBeenCalledWith(
      "http://192.168.1.100:3000/api/health",
      expect.anything(),
    );
  });

  it("returns false when the request throws", async () => {
    mockFetch.mockRejectedValueOnce(new Error("network error"));
    const result = await checkServerHealth("http://192.168.1.100:3000");
    expect(result).toBe(false);
  });

  it("strips a trailing slash from the candidate URL", async () => {
    mockFetch.mockResolvedValueOnce({ ok: true });
    await checkServerHealth("http://192.168.1.100:3000/");
    expect(mockFetch).toHaveBeenCalledWith(
      "http://192.168.1.100:3000/api/health",
      expect.anything(),
    );
  });
});

describe("loginToServer", () => {
  beforeEach(() => {
    mockFetch.mockReset();
    (SecureStore.setItemAsync as jest.Mock).mockClear();
  });

  it("stores tokens and returns success on valid credentials", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ data: { accessToken: "a", refreshToken: "r" }, error: null }),
    });

    const result = await loginToServer("http://192.168.1.100:3000", "user", "pass");
    expect(result).toEqual({ success: true });
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(SECURE_STORE_KEYS.SERVER_URL, "http://192.168.1.100:3000");
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(SECURE_STORE_KEYS.ACCESS_TOKEN, "a");
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(SECURE_STORE_KEYS.REFRESH_TOKEN, "r");
  });

  it("returns invalid_credentials on a 401", async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 401 });
    const result = await loginToServer("http://192.168.1.100:3000", "user", "wrong");
    expect(result).toEqual({ success: false, error: "invalid_credentials" });
  });

  it("returns unreachable when the request throws", async () => {
    mockFetch.mockRejectedValueOnce(new Error("network error"));
    const result = await loginToServer("http://192.168.1.100:3000", "user", "pass");
    expect(result).toEqual({ success: false, error: "unreachable" });
  });
});

describe("apiClient", () => {
  beforeEach(() => {
    mockFetch.mockReset();
    (SecureStore.getItemAsync as jest.Mock).mockReset();
  });

  it("throws ApiOfflineError when no server URL is configured", async () => {
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValue(null);
    await expect(apiClient.get("/recipes")).rejects.toBeInstanceOf(ApiOfflineError);
  });

  it("injects the Authorization header from secure storage", async () => {
    (SecureStore.getItemAsync as jest.Mock).mockImplementation((key: string) => {
      if (key === SECURE_STORE_KEYS.SERVER_URL) return Promise.resolve("http://192.168.1.100:3000");
      if (key === SECURE_STORE_KEYS.ACCESS_TOKEN) return Promise.resolve("token123");
      return Promise.resolve(null);
    });
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ data: [], error: null }),
    });

    await apiClient.get("/recipes");
    const [, options] = mockFetch.mock.calls[0];
    expect(options.headers.Authorization).toBe("Bearer token123");
  });

  it("refreshes the token on a 401 and repeats the same request", async () => {
    const stored: Record<string, string> = {
      [SECURE_STORE_KEYS.SERVER_URL]: "http://192.168.1.100:3000",
      [SECURE_STORE_KEYS.ACCESS_TOKEN]: "expired",
      [SECURE_STORE_KEYS.REFRESH_TOKEN]: "refresh1",
    };
    (SecureStore.getItemAsync as jest.Mock).mockImplementation(async (key: string) => stored[key] ?? null);
    (SecureStore.setItemAsync as jest.Mock).mockImplementation(async (key: string, value: string) => {
      stored[key] = value;
    });
    mockFetch
      .mockResolvedValueOnce({ ok: false, status: 401 })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ data: { accessToken: "fresh", refreshToken: "refresh2" }, error: null }),
      })
      .mockResolvedValueOnce({ ok: true, status: 201, json: async () => ({ data: { id: "done" }, error: null }) });

    const result = await apiClient.post("/chores/{id}/complete", { path: { id: "c1" }, body: { memberId: "m1" } });

    expect(result.data?.id).toBe("done");
    expect(mockFetch.mock.calls.map(([url]) => url)).toEqual([
      "http://192.168.1.100:3000/api/chores/c1/complete",
      "http://192.168.1.100:3000/api/auth/refresh",
      "http://192.168.1.100:3000/api/chores/c1/complete",
    ]);
    const [, retry] = mockFetch.mock.calls[2];
    expect(retry.headers.Authorization).toBe("Bearer fresh");
    expect(retry.body).toBe(JSON.stringify({ memberId: "m1" }));
  });

  it("throws ApiOfflineError when the server can't be reached", async () => {
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValue("http://192.168.1.100:3000");
    mockFetch.mockRejectedValueOnce(new TypeError("Network request failed"));
    await expect(apiClient.get("/recipes")).rejects.toBeInstanceOf(ApiOfflineError);
  });
});
