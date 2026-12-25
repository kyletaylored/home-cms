import { describe, it, expect } from "vitest";
import {
  compareSemver,
  getReleaseChannel,
  isNewerVersion,
  parseSemver,
  pickLatestRelease,
  type ReleaseCandidate,
} from "./semver";

function release(overrides: Partial<ReleaseCandidate> & { tagName: string }): ReleaseCandidate {
  return {
    htmlUrl: `https://github.com/kyletaylored/home-cms/releases/tag/${overrides.tagName}`,
    draft: false,
    prerelease: overrides.tagName.includes("-"),
    publishedAt: "2026-07-01T12:00:00Z",
    ...overrides,
  };
}

describe("parseSemver", () => {
  it("parses stable and prerelease versions with optional leading v and build metadata", () => {
    expect(parseSemver("v1.2.3")).toMatchObject({
      major: 1,
      minor: 2,
      patch: 3,
      prerelease: [],
      normalized: "1.2.3",
      isPrerelease: false,
    });
    expect(parseSemver("0.9.0-beta.1")).toMatchObject({
      major: 0,
      minor: 9,
      patch: 0,
      prerelease: ["beta", "1"],
      normalized: "0.9.0-beta.1",
      isPrerelease: true,
    });
    expect(parseSemver("V2.0.0-rc.1+build.45")).toMatchObject({
      major: 2,
      minor: 0,
      patch: 0,
      prerelease: ["rc", "1"],
      normalized: "2.0.0-rc.1",
      isPrerelease: true,
    });
  });

  it("rejects invalid semver strings and leading zeros", () => {
    expect(parseSemver("")).toBeNull();
    expect(parseSemver("latest")).toBeNull();
    expect(parseSemver("1.2")).toBeNull();
    expect(parseSemver("01.2.3")).toBeNull();
    expect(parseSemver("1.2.3-beta.01")).toBeNull();
    expect(parseSemver("1.2.3-")).toBeNull();
  });
});

describe("compareSemver & isNewerVersion", () => {
  it("orders stable, prerelease, numeric and lexical identifiers per SemVer 2.0.0", () => {
    expect(compareSemver(parseSemver("0.9.0-beta.2")!, parseSemver("0.9.0-beta.10")!)).toBe(-1);
    expect(compareSemver(parseSemver("0.9.0-beta.1")!, parseSemver("0.9.0")!)).toBe(-1);
    expect(compareSemver(parseSemver("0.9.0-alpha.1")!, parseSemver("0.9.0-beta.1")!)).toBe(-1);
    expect(compareSemver(parseSemver("1.0.0-1")!, parseSemver("1.0.0-alpha")!)).toBe(-1);
    expect(compareSemver(parseSemver("1.0.0-alpha")!, parseSemver("1.0.0-alpha.1")!)).toBe(-1);
    expect(compareSemver(parseSemver("1.0.0+build.1")!, parseSemver("1.0.0+build.2")!)).toBe(0);
  });

  it("detects newer versions correctly across channels", () => {
    expect(isNewerVersion("0.9.0-beta.1", "0.9.0-beta.2")).toBe(true);
    expect(isNewerVersion("0.9.0-beta.2", "0.9.0-beta.10")).toBe(true);
    expect(isNewerVersion("0.9.0-beta.1", "0.9.0")).toBe(true);
    expect(isNewerVersion("0.9.0-beta.1", "1.0.0")).toBe(true);
    expect(isNewerVersion("0.9.0-beta.2", "0.9.0-beta.2")).toBe(false);
    expect(isNewerVersion("0.9.0-beta.2", "0.9.0-beta.1")).toBe(false);
    expect(isNewerVersion("1.0.0", "1.0.1")).toBe(true);
    expect(isNewerVersion("1.0.0", "1.0.0")).toBe(false);
    expect(isNewerVersion("1.1.0", "1.0.9")).toBe(false);
    expect(isNewerVersion("dev", "1.0.0")).toBe(false);
    expect(isNewerVersion("1.0.0", "not-a-version")).toBe(false);
  });
});

describe("getReleaseChannel", () => {
  it("classifies prereleases and stable releases", () => {
    expect(getReleaseChannel("0.9.0-beta.1")).toBe("prerelease");
    expect(getReleaseChannel("1.0.0-rc.2")).toBe("prerelease");
    expect(getReleaseChannel("1.0.0")).toBe("stable");
    expect(getReleaseChannel("v0.0.1")).toBe("stable");
  });
});

describe("pickLatestRelease", () => {
  it("on beta channel, picks highest non-draft prerelease or stable release", () => {
    const candidates = [
      release({ tagName: "v0.9.0-beta.1" }),
      release({ tagName: "v0.9.0-beta.2" }),
      release({ tagName: "v0.9.0-beta.10" }),
      release({ tagName: "v9.9.9", draft: true }),
      release({ tagName: "nightly-latest" }),
    ];
    expect(pickLatestRelease(candidates, "prerelease")?.parsed.normalized).toBe("0.9.0-beta.10");

    const withStable = [...candidates, release({ tagName: "v1.0.0", prerelease: false })];
    expect(pickLatestRelease(withStable, "prerelease")?.parsed.normalized).toBe("1.0.0");
  });

  it("on stable channel, ignores drafts, semver prereleases, and releases flagged as prerelease", () => {
    const candidates = [
      release({ tagName: "v1.0.0", prerelease: false }),
      release({ tagName: "v1.2.0-beta.1", prerelease: false }), // semver prerelease even if flag is false
      release({ tagName: "v1.3.0", prerelease: true }), // GitHub prerelease flag
      release({ tagName: "v2.0.0", draft: true, prerelease: false }), // draft
    ];
    expect(pickLatestRelease(candidates, "stable")?.parsed.normalized).toBe("1.0.0");
  });

  it("returns null when no eligible release exists", () => {
    const candidates = [
      release({ tagName: "v1.0.0-beta.1", prerelease: true }),
      release({ tagName: "v1.0.0", draft: true, prerelease: false }),
    ];
    expect(pickLatestRelease(candidates, "stable")).toBeNull();
  });
});
