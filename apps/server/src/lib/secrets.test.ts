import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { settings, SETTING_KEYS } from "@/lib/db/schema";
import { getSetting } from "@/lib/db/settings";
import { storeGeminiKey, retrieveGeminiKey, clearGeminiKey } from "@/lib/ai/gemini";
import { storeOpenAIKey, retrieveOpenAIKey } from "@/lib/ai/openai";
import { storeAnthropicKey, retrieveAnthropicKey } from "@/lib/ai/anthropic";
import { storePexelsKey, retrievePexelsKey, clearPexelsKey } from "@/lib/images/pexels";

// setup.ts's ENCRYPTION_KEY is 16 bytes, which the cipher rejects; use 32 bytes here.
const KEY = "c".repeat(64);

beforeAll(() => {
  process.env.ENCRYPTION_KEY = KEY;
});
beforeEach(() => {
  vi.stubEnv("ENCRYPTION_KEY", KEY);
});
afterEach(() => {
  vi.unstubAllEnvs();
});

async function rawRow(key: string): Promise<string | null> {
  const rows = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
  return rows[0]?.value ?? null;
}

const providers = [
  {
    name: "gemini",
    store: storeGeminiKey,
    retrieve: retrieveGeminiKey,
    encKey: SETTING_KEYS.GEMINI_API_KEY_ENC,
    ivKey: SETTING_KEYS.GEMINI_API_KEY_IV,
  },
  {
    name: "openai",
    store: storeOpenAIKey,
    retrieve: retrieveOpenAIKey,
    encKey: SETTING_KEYS.OPENAI_API_KEY_ENC,
    ivKey: SETTING_KEYS.OPENAI_API_KEY_IV,
  },
  {
    name: "anthropic",
    store: storeAnthropicKey,
    retrieve: retrieveAnthropicKey,
    encKey: SETTING_KEYS.ANTHROPIC_API_KEY_ENC,
    ivKey: SETTING_KEYS.ANTHROPIC_API_KEY_IV,
  },
  {
    name: "pexels",
    store: storePexelsKey,
    retrieve: retrievePexelsKey,
    encKey: SETTING_KEYS.PEXELS_API_KEY_ENC,
    ivKey: SETTING_KEYS.PEXELS_API_KEY_IV,
  },
];

describe.each(providers)("$name key storage", (p) => {
  it("stores ciphertext and IV in settings, never the plaintext key", async () => {
    const plaintext = `sk-${p.name}-${crypto.randomUUID()}`;
    await p.store(plaintext);

    const enc = await rawRow(p.encKey);
    const iv = await rawRow(p.ivKey);
    expect(enc).toBeTruthy();
    expect(iv).toBeTruthy();
    expect(enc).not.toContain(plaintext);
    expect(enc).toMatch(/^[0-9a-f]+$/);
    expect(iv).toMatch(/^[0-9a-f]{24}$/);

    // The plaintext must not be stored in any settings row.
    const all = await db.select().from(settings);
    for (const row of all) {
      expect(row.value ?? "").not.toContain(plaintext);
    }
  });

  it("round-trips: retrieve returns the stored plaintext", async () => {
    const plaintext = `sk-${p.name}-${crypto.randomUUID()}`;
    await p.store(plaintext);
    expect(await p.retrieve()).toBe(plaintext);
  });

  it("overwrites the previous key on re-store", async () => {
    await p.store("first-key-value");
    const firstEnc = await rawRow(p.encKey);
    await p.store("second-key-value");
    expect(await rawRow(p.encKey)).not.toBe(firstEnc);
    expect(await p.retrieve()).toBe("second-key-value");
  });

  it("retrieve returns null when no key has been stored", async () => {
    // Remove any previous rows for this provider so the "unset" state is real.
    await db.delete(settings).where(eq(settings.key, p.encKey));
    await db.delete(settings).where(eq(settings.key, p.ivKey));
    expect(await p.retrieve()).toBeNull();
  });

  it("retrieve returns null when only one of ciphertext/IV is present", async () => {
    await p.store("half-stored-key");
    await db.delete(settings).where(eq(settings.key, p.ivKey));
    expect(await p.retrieve()).toBeNull();
  });

  it("retrieve throws (does not return garbage) when the ciphertext was tampered with", async () => {
    await p.store("tamper-me-key");
    const enc = (await rawRow(p.encKey))!;
    const flipped = Buffer.from(enc, "hex");
    flipped[0] = flipped[0]! ^ 0xff;
    await db.update(settings).set({ value: flipped.toString("hex") }).where(eq(settings.key, p.encKey));
    await expect(p.retrieve()).rejects.toThrow();
  });
});

describe("gemini clearGeminiKey", () => {
  it("removes both the ciphertext and the IV rows", async () => {
    await storeGeminiKey("to-be-cleared");
    await clearGeminiKey();
    expect(await rawRow(SETTING_KEYS.GEMINI_API_KEY_ENC)).toBeNull();
    expect(await rawRow(SETTING_KEYS.GEMINI_API_KEY_IV)).toBeNull();
    expect(await retrieveGeminiKey()).toBeNull();
  });
});

describe("pexels clearPexelsKey", () => {
  it("removes both the ciphertext and the IV rows", async () => {
    await storePexelsKey("to-be-cleared");
    await clearPexelsKey();
    expect(await getSetting(SETTING_KEYS.PEXELS_API_KEY_ENC)).toBeNull();
    expect(await getSetting(SETTING_KEYS.PEXELS_API_KEY_IV)).toBeNull();
    expect(await retrievePexelsKey()).toBeNull();
  });
});

describe("key storage requires a valid ENCRYPTION_KEY", () => {
  it("refuses to store a key when ENCRYPTION_KEY is missing, leaving no plaintext behind", async () => {
    await db.delete(settings).where(eq(settings.key, SETTING_KEYS.OPENAI_API_KEY_ENC));
    vi.stubEnv("ENCRYPTION_KEY", "");
    await expect(storeOpenAIKey("no-key-configured")).rejects.toThrow("ENCRYPTION_KEY is not set");
    expect(await rawRow(SETTING_KEYS.OPENAI_API_KEY_ENC)).toBeNull();
  });
});
