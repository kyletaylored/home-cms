import { describe, it, expect, afterEach, vi } from "vitest";
import pkg from "../../../../package.json";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function health() {
  const { GET } = await import("./route");
  return (await GET()).json();
}

describe("GET /api/health", () => {
  it("reports the package.json version", async () => {
    vi.stubEnv("APP_VERSION", "");
    vi.resetModules();
    const body = await health();
    expect(body.data).toEqual({ status: "ok", version: pkg.version });
  });

  it("lets APP_VERSION override it", async () => {
    vi.stubEnv("APP_VERSION", "0.9.0-beta.1");
    vi.resetModules();
    expect((await health()).data.version).toBe("0.9.0-beta.1");
  });
});
