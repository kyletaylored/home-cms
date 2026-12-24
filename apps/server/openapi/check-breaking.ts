// `pnpm --filter server openapi:breaking [base]`: compares openapi.json with the one on the base branch
// (default origin/main) and fails on a breaking change that breaking-changes.md doesn't acknowledge.
// Needs oasdiff (https://github.com/oasdiff/oasdiff/releases) on PATH, or its path in OASDIFF_BIN.
// CI pins the version in .github/workflows/ci.yml.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { acknowledgedFingerprints, acknowledgementLine, type BreakingChange } from "./contract";

const openapiDir = dirname(fileURLToPath(import.meta.url));
const specFile = join(openapiDir, "openapi.json");
const logFile = join(openapiDir, "breaking-changes.md");

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function run(command: string, args: string[]) {
  const result = spawnSync(command, args, { cwd: openapiDir, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  if (result.error) {
    const missing = (result.error as NodeJS.ErrnoException).code === "ENOENT";
    fail(missing ? `${command} was not found. See the top of openapi/check-breaking.ts.` : String(result.error));
  }
  return result;
}

function git(...args: string[]): string {
  const result = run("git", args);
  if (result.status !== 0) fail(`git ${args.join(" ")} failed:\n${result.stderr}`);
  return result.stdout;
}

const baseRef = process.argv[2] ?? "origin/main";
// The common ancestor, so work that landed on the base since this branch started isn't read as removed.
const base = git("merge-base", baseRef, "HEAD").trim();
const baseSpec = git("show", `${base}:./openapi.json`);
const logOnBase = git("ls-tree", "--name-only", base, "./breaking-changes.md").trim() !== "";
const baseLog = logOnBase ? git("show", `${base}:./breaking-changes.md`) : "";

const tempDir = mkdtempSync(join(tmpdir(), "openapi-base-"));
let output: ReturnType<typeof run>;
try {
  const baseFile = join(tempDir, "base.json");
  writeFileSync(baseFile, baseSpec);
  output = run(process.env.OASDIFF_BIN || "oasdiff", [
    "breaking",
    baseFile,
    specFile,
    "--format=json",
    // Without this, a change inside a shared schema extended with `allOf` is only a vague warning.
    "--flatten-allof",
    // Any value above 0 makes `x-sunset` mandatory on a deprecation, so nothing can be deprecated and
    // then removed straight away. There is no longer minimum notice while the project is on v1.
    "--deprecation-days-stable=1",
  ]);
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}
if (output.status !== 0) fail(`oasdiff failed (exit ${output.status}):\n${output.stderr}`);

// Warnings count too: oasdiff uses them for changes that break only some clients.
const changes = JSON.parse(output.stdout) as BreakingChange[];
const acknowledged = acknowledgedFingerprints(existsSync(logFile) ? readFileSync(logFile, "utf8") : "", baseLog);
const open = changes.filter((change) => !acknowledged.has(change.fingerprint));

if (open.length > 0) {
  fail(
    `${open.length} breaking API change(s) compared with ${baseRef}, not acknowledged.\n` +
      "An installed mobile app can be older or newer than the server. Make the change additive if you can.\n" +
      "If the break is intended, add these lines to apps/server/openapi/breaking-changes.md, each with a reason:\n\n" +
      open.map(acknowledgementLine).join("\n"),
  );
}
console.log(
  changes.length === 0
    ? `No breaking API changes compared with ${baseRef}.`
    : `${changes.length} breaking API change(s) compared with ${baseRef}, all acknowledged.`,
);
