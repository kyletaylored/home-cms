import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { encryptSecret, decryptSecret } from "@/lib/crypto";

// src/test/setup.ts sets ENCRYPTION_KEY to 32 hex chars (16 bytes), which the
// cipher rejects. Use a proper 64-hex-char (32-byte) key for this file.
const KEY_A = "a".repeat(64);
const KEY_B = "b".repeat(64);

beforeEach(() => {
  vi.stubEnv("ENCRYPTION_KEY", KEY_A);
});
afterEach(() => {
  vi.unstubAllEnvs();
});

function flipHexByte(hex: string, byteIndex: number): string {
  const buf = Buffer.from(hex, "hex");
  buf[byteIndex] = buf[byteIndex]! ^ 0xff;
  return buf.toString("hex");
}

describe("encryptSecret / decryptSecret", () => {
  it("round-trips a plaintext API key", () => {
    const { encrypted, iv } = encryptSecret("sk-live-abc123");
    expect(decryptSecret(encrypted, iv)).toBe("sk-live-abc123");
  });

  it("does not contain the plaintext in the ciphertext", () => {
    const { encrypted, iv } = encryptSecret("sk-live-abc123");
    expect(encrypted).not.toContain(Buffer.from("sk-live-abc123").toString("hex"));
    expect(Buffer.from(encrypted, "hex").toString("utf8")).not.toContain("sk-live-abc123");
    expect(iv).toMatch(/^[0-9a-f]{24}$/); // 12-byte IV
  });

  it("uses a fresh IV per call, so the same plaintext encrypts differently", () => {
    const first = encryptSecret("same-value");
    const second = encryptSecret("same-value");
    expect(first.iv).not.toBe(second.iv);
    expect(first.encrypted).not.toBe(second.encrypted);
    expect(decryptSecret(first.encrypted, first.iv)).toBe("same-value");
    expect(decryptSecret(second.encrypted, second.iv)).toBe("same-value");
  });

  it("round-trips unicode and empty strings", () => {
    const unicode = "clé-🔑-密钥";
    const u = encryptSecret(unicode);
    expect(decryptSecret(u.encrypted, u.iv)).toBe(unicode);

    const e = encryptSecret("");
    expect(decryptSecret(e.encrypted, e.iv)).toBe("");
  });

  it("fails when a ciphertext byte is tampered with", () => {
    const { encrypted, iv } = encryptSecret("sk-live-abc123");
    const tampered = flipHexByte(encrypted, 0);
    expect(() => decryptSecret(tampered, iv)).toThrow();
  });

  it("fails when the auth tag is tampered with", () => {
    const { encrypted, iv } = encryptSecret("sk-live-abc123");
    const buf = Buffer.from(encrypted, "hex");
    const tagIndex = buf.length - 1; // last byte belongs to the 16-byte GCM tag
    const tampered = flipHexByte(encrypted, tagIndex);
    expect(() => decryptSecret(tampered, iv)).toThrow();
  });

  it("fails when the IV is wrong", () => {
    const { encrypted } = encryptSecret("sk-live-abc123");
    const otherIv = encryptSecret("unrelated").iv;
    expect(() => decryptSecret(encrypted, otherIv)).toThrow();
  });

  it("fails to decrypt under a different ENCRYPTION_KEY", () => {
    const { encrypted, iv } = encryptSecret("sk-live-abc123");
    vi.stubEnv("ENCRYPTION_KEY", KEY_B);
    expect(() => decryptSecret(encrypted, iv)).toThrow();
  });

  it("throws when ENCRYPTION_KEY is missing", () => {
    vi.stubEnv("ENCRYPTION_KEY", "");
    expect(() => encryptSecret("x")).toThrow("ENCRYPTION_KEY is not set");
    expect(() => decryptSecret("00", "00")).toThrow("ENCRYPTION_KEY is not set");
  });

  it("throws when ENCRYPTION_KEY is shorter than 32 bytes", () => {
    vi.stubEnv("ENCRYPTION_KEY", "0123456789abcdef0123456789abcdef"); // 16 bytes
    expect(() => encryptSecret("x")).toThrow("must be 32 bytes");
  });

  it("throws when ENCRYPTION_KEY is longer than 32 bytes", () => {
    vi.stubEnv("ENCRYPTION_KEY", "a".repeat(66));
    expect(() => encryptSecret("x")).toThrow("must be 32 bytes");
  });

  it("throws when ENCRYPTION_KEY is not hex (decodes to zero bytes)", () => {
    vi.stubEnv("ENCRYPTION_KEY", "not-hex-at-all-not-hex-at-all-not-hex-at-all-xx");
    expect(() => encryptSecret("x")).toThrow("must be 32 bytes");
  });
});
