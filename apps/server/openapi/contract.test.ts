import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  acknowledgedFingerprints,
  acknowledgementLine,
  coverageProblems,
  exportedMethods,
  isStale,
  routeOperations,
  specOperations,
  specPath,
} from "./contract";

describe("exportedMethods", () => {
  it.each([
    ["functions", "export async function GET() {}\nexport function POST() {}", ["GET", "POST"]],
    ["constants", "export const PATCH = withAuth(() => {});", ["PATCH"]],
    ["renamed exports", "const handler = 1;\nexport { handler as GET, handler as POST };", ["GET", "POST"]],
    ["re-exports", 'export { DELETE } from "../route";', ["DELETE"]],
    ["destructured handlers", "export const { GET, post: PUT } = handlers;", ["GET", "PUT"]],
  ])("finds %s", (_label, source, methods) => {
    expect(exportedMethods(source)).toEqual(methods);
  });

  it("ignores comments, unexported handlers and other exports", () => {
    const source = '// export function GET() {}\nfunction POST() {}\nexport const dynamic = "force-dynamic";\nexport type PUT = 1;';
    expect(exportedMethods(source)).toEqual([]);
  });

  it("rejects `export *`, which hides the methods", () => {
    expect(() => exportedMethods('export * from "../route";')).toThrow(/by name/);
  });
});

describe("specPath", () => {
  it.each([
    ["chores", "/chores"],
    ["chores/[id]/assignments/[assignmentId]", "/chores/{id}/assignments/{assignmentId}"],
    ["google-auth/[...nextauth]", "/google-auth/{nextauth}"],
    ["(internal)/docs/[[...slug]]", "/docs/{slug}"],
  ])("maps %s to %s", (folder, path) => {
    expect(specPath(folder)).toBe(path);
  });
});

describe("routes, spec and files", () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "contract-"));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("reports a handler without an operation and an operation without a handler", () => {
    mkdirSync(join(dir, "chores/[id]"), { recursive: true });
    mkdirSync(join(dir, "openapi.json"));
    writeFileSync(join(dir, "chores/[id]/route.ts"), "export function GET() {}\nexport function PUT() {}");
    writeFileSync(join(dir, "openapi.json/route.ts"), "export function GET() {}");
    const operations = specOperations({ paths: { "/chores/{id}": { get: {}, delete: {}, parameters: [] } } });

    expect(coverageProblems(routeOperations(dir), operations)).toEqual([
      expect.stringContaining("PUT /chores/{id} has a route handler but no operation"),
      expect.stringContaining("DELETE /chores/{id} is in the spec but has no route handler"),
    ]);
  });

  it("treats a file as stale on a content change, not on line endings", () => {
    const file = join(dir, "openapi.yaml");
    writeFileSync(file, "a: 1\r\nb: 2\r\n");
    expect(isStale(file, "a: 1\nb: 2\n")).toBe(false);
    expect(isStale(file, "a: 1\nb: 3\n")).toBe(true);
    expect(isStale(join(dir, "missing.yaml"), "")).toBe(true);
  });
});

describe("acknowledgedFingerprints", () => {
  const change = {
    id: "api-removed-without-deprecation",
    text: "API removed without deprecation",
    operation: "GET",
    path: "/chores/board",
    fingerprint: "a95a7976bbc7",
  };
  const line = `${acknowledgementLine(change)}no released app calls it`;

  it("accepts a line this branch adds, with a reason", () => {
    expect([...acknowledgedFingerprints(`# Log\r\n${line}\r\n`, "# Log\n")]).toEqual(["a95a7976bbc7"]);
  });

  it("ignores a line without a reason", () => {
    expect(acknowledgedFingerprints(acknowledgementLine(change), "").size).toBe(0);
  });

  it("ignores a line that is already on the base", () => {
    expect(acknowledgedFingerprints(`# Log\n${line}\n`, `# Log\n${line}\n`).size).toBe(0);
  });
});
