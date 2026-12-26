import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { encodeQr } from "./qr";

const fingerprint = (text: string) =>
  createHash("sha256")
    .update(encodeQr(text)!.map((row) => row.map(Number).join("")).join("\n"))
    .digest("hex")
    .slice(0, 16);

describe("encodeQr", () => {
  // These codes were read back with OpenCV's QR decoder when the fingerprints were taken. If a change here alters one,
  // scan the new code with a camera before updating the fingerprint.
  it.each([
    ["HOME", 21, "e4a3d18e28e1aadf"],
    [`http://192.168.1.50:4663/pair#token=${"0123456789abcdef".repeat(4)}`, 41, "22da9340713c8145"],
    [`https://home.example.com/pair#token=${"f".repeat(170)}`, 57, "7b8504ffa5b18509"],
  ])("draws a readable code for %s", (text, size, expected) => {
    const modules = encodeQr(text)!;
    expect(modules).toHaveLength(size);
    expect(modules.every((row) => row.length === size)).toBe(true);
    expect(fingerprint(text)).toBe(expected);
  });

  it("gives up on text that is too long", () => {
    expect(encodeQr("a".repeat(213))).not.toBeNull();
    expect(encodeQr("a".repeat(214))).toBeNull();
  });
});
