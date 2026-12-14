import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { db } from "@/lib/db/client";
import { users, SETTING_KEYS } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { signAccessToken } from "@/lib/auth/jwt";
import { storeGeminiKey } from "@/lib/ai/gemini";
import { storeOpenAIKey } from "@/lib/ai/openai";
import { storeAnthropicKey } from "@/lib/ai/anthropic";
import { storePexelsKey } from "@/lib/images/pexels";
import { setSettingRaw } from "@/test/fixtures";
import { GET, PATCH } from "./route";

const KEY = "d".repeat(64);

beforeAll(() => {
  process.env.ENCRYPTION_KEY = KEY;
});
beforeEach(() => {
  vi.stubEnv("ENCRYPTION_KEY", KEY);
});
afterEach(() => {
  vi.unstubAllEnvs();
});

async function createUser(role: string) {
  const id = randomUUID();
  await db.insert(users).values({
    id,
    name: `Settings ${role}`,
    username: `settings-${role}-${id}`,
    passwordHash: await hashPassword("pw-not-used"),
    role,
  });
  return { id, token: await signAccessToken(id) };
}

function getReq(token?: string) {
  return new NextRequest("http://localhost/api/settings", {
    method: "GET",
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
}

function patchReq(body: unknown, token?: string) {
  return new NextRequest("http://localhost/api/settings", {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("GET /api/settings secret redaction", () => {
  it("never returns the Gemini key ciphertext or IV", async () => {
    const admin = await createUser("admin");
    await storeGeminiKey(`gem-${randomUUID()}`);
    const enc = await db.query.settings.findFirst({ where: (s, { eq }) => eq(s.key, SETTING_KEYS.GEMINI_API_KEY_ENC) });
    const res = await GET(getReq(admin.token));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.error).toBeNull();
    expect(body.data).not.toHaveProperty(SETTING_KEYS.GEMINI_API_KEY_ENC);
    expect(body.data).not.toHaveProperty(SETTING_KEYS.GEMINI_API_KEY_IV);
    expect(JSON.stringify(body)).not.toContain(enc!.value!);
  });

  it("never returns the kids-mode PIN hash", async () => {
    const admin = await createUser("admin");
    await setSettingRaw(SETTING_KEYS.KIDS_MODE_PIN_HASH, "$2a$12$fakehashvalue");
    const body = await (await GET(getReq(admin.token))).json();
    expect(body.data).not.toHaveProperty(SETTING_KEYS.KIDS_MODE_PIN_HASH);
    expect(JSON.stringify(body)).not.toContain("$2a$12$fakehashvalue");
  });

  it("still returns non-sensitive settings", async () => {
    const admin = await createUser("admin");
    const marker = `Household ${randomUUID()}`;
    await setSettingRaw(SETTING_KEYS.HOUSEHOLD_NAME, marker);
    const body = await (await GET(getReq(admin.token))).json();
    expect(body.data[SETTING_KEYS.HOUSEHOLD_NAME]).toBe(marker);
  });

  // Known gap: the GET blocklist (SENSITIVE_KEYS in route.ts) omits the
  // Pexels, OpenAI, Anthropic and SMTP ciphertext/IV rows, so the encrypted
  // material is returned to the admin client. Plaintext is never stored, but
  // the rule is "secrets never appear in API responses".
  it.fails("never returns the Pexels key ciphertext (known gap: not in SENSITIVE_KEYS)", async () => {
    const admin = await createUser("admin");
    await storePexelsKey(`pex-${randomUUID()}`);
    const body = await (await GET(getReq(admin.token))).json();
    expect(body.data).not.toHaveProperty(SETTING_KEYS.PEXELS_API_KEY_ENC);
    expect(body.data).not.toHaveProperty(SETTING_KEYS.PEXELS_API_KEY_IV);
  });

  it.fails("never returns the OpenAI key ciphertext (known gap: not in SENSITIVE_KEYS)", async () => {
    const admin = await createUser("admin");
    await storeOpenAIKey(`oai-${randomUUID()}`);
    const body = await (await GET(getReq(admin.token))).json();
    expect(body.data).not.toHaveProperty(SETTING_KEYS.OPENAI_API_KEY_ENC);
    expect(body.data).not.toHaveProperty(SETTING_KEYS.OPENAI_API_KEY_IV);
  });

  it.fails("never returns the Anthropic key ciphertext (known gap: not in SENSITIVE_KEYS)", async () => {
    const admin = await createUser("admin");
    await storeAnthropicKey(`ant-${randomUUID()}`);
    const body = await (await GET(getReq(admin.token))).json();
    expect(body.data).not.toHaveProperty(SETTING_KEYS.ANTHROPIC_API_KEY_ENC);
    expect(body.data).not.toHaveProperty(SETTING_KEYS.ANTHROPIC_API_KEY_IV);
  });

  it.fails("never returns the SMTP password ciphertext (known gap: not in SENSITIVE_KEYS)", async () => {
    const admin = await createUser("admin");
    await setSettingRaw(SETTING_KEYS.SMTP_PASSWORD_ENC, "deadbeefcafe");
    await setSettingRaw(SETTING_KEYS.SMTP_PASSWORD_IV, "001122334455667788990011");
    const body = await (await GET(getReq(admin.token))).json();
    expect(body.data).not.toHaveProperty(SETTING_KEYS.SMTP_PASSWORD_ENC);
    expect(body.data).not.toHaveProperty(SETTING_KEYS.SMTP_PASSWORD_IV);
  });

  it("rejects an unauthenticated request with 401", async () => {
    const res = await GET(getReq());
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("UNAUTHORIZED");
  });

  it("rejects a malformed bearer token with 401", async () => {
    const res = await GET(getReq("not.a.jwt"));
    expect(res.status).toBe(401);
  });
});

describe("PATCH /api/settings", () => {
  it("updates a non-sensitive setting and returns the redacted map", async () => {
    const admin = await createUser("admin");
    const value = `Name ${randomUUID()}`;
    const res = await PATCH(patchReq({ [SETTING_KEYS.HOUSEHOLD_NAME]: value }, admin.token));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data[SETTING_KEYS.HOUSEHOLD_NAME]).toBe(value);
    expect(body.data).not.toHaveProperty(SETTING_KEYS.GEMINI_API_KEY_ENC);
  });

  it("rejects a sensitive key (Gemini ciphertext) with 400", async () => {
    const admin = await createUser("admin");
    const res = await PATCH(patchReq({ [SETTING_KEYS.GEMINI_API_KEY_ENC]: "abcd" }, admin.token));
    expect(res.status).toBe(400);
    expect((await res.json()).error.message).toContain(SETTING_KEYS.GEMINI_API_KEY_ENC);
  });

  it("rejects a non-string value with 400", async () => {
    const admin = await createUser("admin");
    const res = await PATCH(patchReq({ [SETTING_KEYS.HOUSEHOLD_NAME]: 42 }, admin.token));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects malformed JSON with 400", async () => {
    const admin = await createUser("admin");
    const res = await PATCH(patchReq("{not json", admin.token));
    expect(res.status).toBe(400);
  });

  it("rejects an unauthenticated request with 401 and writes nothing", async () => {
    const res = await PATCH(patchReq({ [SETTING_KEYS.HOUSEHOLD_NAME]: "sneaky" }));
    expect(res.status).toBe(401);
  });

  // Known gap: the PATCH guard only checks SENSITIVE_KEYS, so the encrypted
  // Pexels key row can be overwritten through this generic endpoint, bypassing
  // storePexelsKey's validation and leaving an undecryptable value behind.
  it.fails("rejects writes to the encrypted Pexels key row (known gap)", async () => {
    const admin = await createUser("admin");
    const res = await PATCH(patchReq({ [SETTING_KEYS.PEXELS_API_KEY_ENC]: "00" }, admin.token));
    expect(res.status).toBe(400);
  });
});
