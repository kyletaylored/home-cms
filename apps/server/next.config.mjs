import { fileURLToPath } from "node:url";
import { dirname } from "node:path";
import { readFileSync } from "node:fs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The e2e server sets NEXT_DIST_DIR so it can run next to a regular dev server (Next locks <distDir>/dev).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  output: "standalone",
  // Single version source: package.json, overridable at build time via APP_VERSION (Docker release stamps the tag).
  // GIT_SHA and GIT_REPOSITORY_URL are set by the image workflows and reported with OpenTelemetry data.
  env: {
    APP_VERSION: process.env.APP_VERSION || pkg.version,
    GIT_SHA: process.env.GIT_SHA ?? "",
    GIT_REPOSITORY_URL: process.env.GIT_REPOSITORY_URL ?? "",
  },
  // The app never uses next/image. This turns off the public /_next/image endpoint, which decodes images with sharp and
  // has had critical remote code execution holes (GHSA-2xp9-vwfh-vxw4, GHSA-2464-fhr4-w9xw).
  images: { unoptimized: true },
  // By default `next dev` writes its own instructions for coding agents into AGENTS.md. Ours is written by hand.
  agentRules: false,
  experimental: { agentUpgrade: false },
  turbopack: {
    // Next 16's Turbopack root auto-detection walks up looking for
    // lockfiles and can land on an unrelated one outside this repo entirely
    // (e.g. a stray package-lock.json in a parent directory holding other,
    // unrelated projects) — pin it explicitly to this monorepo's root.
    root: dirname(dirname(__dirname)),
  },
  // OTel's auto-instrumentation packages dynamically require optional peer
  // instrumentations (e.g. @opentelemetry/winston-transport) that aren't
  // installed — fine at runtime (they no-op), but webpack tries to resolve
  // them statically when bundled, producing build-time warnings. Marking
  // them external skips bundling and uses real Node `require`.
  serverExternalPackages: [
    "better-sqlite3",
    "@opentelemetry/sdk-node",
    "@opentelemetry/auto-instrumentations-node",
    "@opentelemetry/resource-detector-container",
  ],
};

export default nextConfig;
