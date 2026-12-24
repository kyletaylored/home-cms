import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db/client";
import { settings, SETTING_KEYS } from "@/lib/db/schema";
import { setSetting } from "@/lib/db/settings";
import { inArray } from "drizzle-orm";
import { getActiveProviderStatus } from "./activeProvider";

describe("getActiveProviderStatus", () => {
  beforeEach(async () => {
    await db.delete(settings).where(
      inArray(settings.key, [
        SETTING_KEYS.AI_ACTIVE_PROVIDER,
        SETTING_KEYS.GEMINI_API_KEY_ENC,
        SETTING_KEYS.GEMINI_API_KEY_IV,
        SETTING_KEYS.OPENAI_API_KEY_ENC,
        SETTING_KEYS.OPENAI_API_KEY_IV,
        SETTING_KEYS.ANTHROPIC_API_KEY_ENC,
        SETTING_KEYS.ANTHROPIC_API_KEY_IV,
      ]),
    );
  });

  it("reports unconfigured when the active provider has no saved key", async () => {
    const status = await getActiveProviderStatus();
    expect(status).toEqual({ provider: "gemini", configured: false });
  });

  it("reports the selected provider cleanly without exposing any key fields", async () => {
    await setSetting(SETTING_KEYS.AI_ACTIVE_PROVIDER, "openai");
    const status = await getActiveProviderStatus();
    expect(status).toEqual({ provider: "openai", configured: false });
    expect(Object.keys(status).sort()).toEqual(["configured", "provider"]);
  });

  it("returns unconfigured instead of throwing when stored ciphertext cannot be decrypted", async () => {
    await setSetting(SETTING_KEYS.AI_ACTIVE_PROVIDER, "gemini");
    await setSetting(SETTING_KEYS.GEMINI_API_KEY_ENC, "not-valid-ciphertext");
    await setSetting(SETTING_KEYS.GEMINI_API_KEY_IV, "not-a-valid-iv");

    const status = await getActiveProviderStatus();
    expect(status).toEqual({ provider: "gemini", configured: false });
  });
});
