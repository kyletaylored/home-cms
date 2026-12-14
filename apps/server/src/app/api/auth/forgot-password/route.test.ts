import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

const sendEmail = vi.fn(async (_m: { text: string }) => {});
const createPasswordResetToken = vi.fn(async () => "tok123");

vi.mock("@/lib/auth/user-lookup", () => ({
  findUserByLoginIdentifier: vi.fn(async () => ({ id: "u1", email: "a@example.com" })),
}));
vi.mock("@/lib/auth/password-reset", () => ({ createPasswordResetToken }));
vi.mock("@/lib/email/smtp-settings", () => ({ isSmtpConfigured: vi.fn(async () => true) }));
vi.mock("@/lib/email/mailer", () => ({
  sendEmail,
  buildPasswordResetEmail: (_h: string, url: string) => ({ subject: "s", html: url, text: url }),
}));
vi.mock("@/lib/db/settings", () => ({ getSetting: vi.fn(async () => "Home") }));

beforeEach(() => {
  sendEmail.mockClear();
  createPasswordResetToken.mockClear();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function post() {
  const { POST } = await import("./route");
  const req = new Request("http://evil.example/api/auth/forgot-password", {
    method: "POST",
    headers: { host: "evil.example", "x-forwarded-host": "evil.example", "content-type": "application/json" },
    body: JSON.stringify({ identifier: "alice" }),
  });
  return POST(req as never);
}

describe("POST /api/auth/forgot-password", () => {
  it("builds the link from NEXTAUTH_URL, ignoring a spoofed Host", async () => {
    vi.stubEnv("NEXTAUTH_URL", "https://home.example.com/");
    const res = await post();
    expect(res.status).toBe(200);
    const mail = sendEmail.mock.calls[0]![0];
    expect(mail.text).toBe("https://home.example.com/reset-password?token=tok123");
    expect(mail.text).not.toContain("evil.example");
  });

  it("keeps http for an http NEXTAUTH_URL", async () => {
    vi.stubEnv("NEXTAUTH_URL", "http://192.168.1.10:3000");
    await post();
    const mail = sendEmail.mock.calls[0]![0];
    expect(mail.text).toBe("http://192.168.1.10:3000/reset-password?token=tok123");
  });

  it("sends nothing but still returns success when NEXTAUTH_URL is unset", async () => {
    vi.stubEnv("NEXTAUTH_URL", "");
    const res = await post();
    expect(res.status).toBe(200);
    expect((await res.json()).error).toBeNull();
    expect(sendEmail).not.toHaveBeenCalled();
    expect(createPasswordResetToken).not.toHaveBeenCalled();
  });
});
