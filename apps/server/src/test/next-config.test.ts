import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config.mjs";

describe("next.config", () => {
  it("keeps the unused image optimizer endpoint off", () => {
    expect(nextConfig.images?.unoptimized).toBe(true);
  });

  it("stops next dev from writing to AGENTS.md", () => {
    expect(nextConfig.agentRules).toBe(false);
    expect(nextConfig.experimental?.agentUpgrade).toBe(false);
  });
});
