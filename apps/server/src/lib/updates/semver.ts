export interface ParsedSemver {
  major: number;
  minor: number;
  patch: number;
  prerelease: string[];
  raw: string;
  normalized: string;
  isPrerelease: boolean;
}

export interface ReleaseCandidate {
  tagName: string;
  htmlUrl: string;
  draft: boolean;
  prerelease: boolean;
  publishedAt: string | null;
}

export interface SelectedRelease extends ReleaseCandidate {
  parsed: ParsedSemver;
}

const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const NUMERIC_ID_RE = /^\d+$/;

/**
 * Parses a SemVer 2.0.0 version string, accepting an optional leading "v" or "V".
 * Returns null when the input is not a valid semver string.
 */
export function parseSemver(input: string): ParsedSemver | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const withoutPrefix = trimmed.replace(/^[vV]/, "");
  const match = SEMVER_RE.exec(withoutPrefix);
  if (!match) return null;

  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  if (!Number.isSafeInteger(major) || !Number.isSafeInteger(minor) || !Number.isSafeInteger(patch)) {
    return null;
  }

  const prereleaseStr = match[4];
  const prerelease = prereleaseStr ? prereleaseStr.split(".") : [];

  // Per SemVer 2.0.0, numeric prerelease identifiers must not have leading zeros.
  for (const id of prerelease) {
    if (NUMERIC_ID_RE.test(id) && id.length > 1 && id.startsWith("0")) {
      return null;
    }
  }

  const normalized =
    prerelease.length > 0
      ? `${major}.${minor}.${patch}-${prerelease.join(".")}`
      : `${major}.${minor}.${patch}`;

  return {
    major,
    minor,
    patch,
    prerelease,
    raw: trimmed,
    normalized,
    isPrerelease: prerelease.length > 0,
  };
}

/**
 * Compares two parsed semver values according to SemVer 2.0.0 precedence rules.
 * Returns -1 when a < b, 0 when a == b, and 1 when a > b.
 */
export function compareSemver(a: ParsedSemver, b: ParsedSemver): -1 | 0 | 1 {
  if (a.major !== b.major) return a.major < b.major ? -1 : 1;
  if (a.minor !== b.minor) return a.minor < b.minor ? -1 : 1;
  if (a.patch !== b.patch) return a.patch < b.patch ? -1 : 1;

  const aPre = a.prerelease;
  const bPre = b.prerelease;
  if (aPre.length === 0 && bPre.length === 0) return 0;
  if (aPre.length > 0 && bPre.length === 0) return -1;
  if (aPre.length === 0 && bPre.length > 0) return 1;

  const len = Math.min(aPre.length, bPre.length);
  for (let i = 0; i < len; i++) {
    const ai = aPre[i];
    const bi = bPre[i];
    if (ai === bi) continue;

    const aIsNum = NUMERIC_ID_RE.test(ai);
    const bIsNum = NUMERIC_ID_RE.test(bi);
    if (aIsNum && bIsNum) {
      const an = Number(ai);
      const bn = Number(bi);
      if (an !== bn) return an < bn ? -1 : 1;
      continue;
    }
    // Numeric identifiers always have lower precedence than non-numeric identifiers.
    if (aIsNum !== bIsNum) return aIsNum ? -1 : 1;
    // Compare non-numeric identifiers lexically in ASCII sort order.
    return ai < bi ? -1 : 1;
  }

  if (aPre.length === bPre.length) return 0;
  return aPre.length < bPre.length ? -1 : 1;
}

export function getReleaseChannel(currentVersion: string): "stable" | "prerelease" {
  const parsed = parseSemver(currentVersion);
  if (parsed) return parsed.isPrerelease ? "prerelease" : "stable";
  return currentVersion.includes("-") ? "prerelease" : "stable";
}

/**
 * Selects the highest eligible release for the given channel:
 * - Always ignores drafts and invalid semver tags.
 * - On "stable", ignores prereleases (both GitHub's flag and semver prerelease tags).
 * - On "prerelease", considers both prereleases and stable releases.
 */
export function pickLatestRelease(
  releases: readonly ReleaseCandidate[],
  channel: "stable" | "prerelease",
): SelectedRelease | null {
  let best: SelectedRelease | null = null;

  for (const release of releases) {
    if (release.draft) continue;
    const parsed = parseSemver(release.tagName);
    if (!parsed) continue;

    const isPre = release.prerelease || parsed.isPrerelease;
    if (channel === "stable" && isPre) continue;

    if (!best || compareSemver(parsed, best.parsed) > 0) {
      best = {
        ...release,
        prerelease: isPre,
        parsed,
      };
    }
  }

  return best;
}

/**
 * Determines whether candidate is strictly newer than current.
 * Returns false if either version cannot be parsed.
 */
export function isNewerVersion(currentVersion: string, candidateVersion: string): boolean {
  const current = parseSemver(currentVersion);
  const candidate = parseSemver(candidateVersion);
  if (!current || !candidate) return false;
  return compareSemver(candidate, current) > 0;
}
