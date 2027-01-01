import { describe, expect, it } from "vitest";
import { formatPairingCode, normalizePairingCode, readPairingCode, screenApprovalUrl } from "@home-cms/shared";

describe("pairing codes", () => {
  it("are forgiving to type and easy to read", () => {
    expect(normalizePairingCode("o i-l 1 0 a")).toBe("01110A");
    expect(formatPairingCode("k7p2qf")).toBe("K7P-2QF");
  });

  it("are read from what a tablet's QR code holds, or from what someone types", () => {
    expect(readPairingCode(screenApprovalUrl("http://192.168.1.50:4663", "K7P2QF"))).toBe("K7P2QF");
    expect(readPairingCode(" k7p-2qf ")).toBe("K7P2QF");
  });

  it.each(["", "K7P2Q", "http://192.168.1.50:4663", "https://example.com/?code=K7P2QF", "K7P2QFX"])("aren't read from %j", (text) => {
    expect(readPairingCode(text)).toBeNull();
  });
});
