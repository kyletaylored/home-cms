import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

// The file people paste into TrueNAS. docker/truenas/check.sh runs it for real; this catches slips on every test run.
const file = path.resolve(import.meta.dirname, "../../../../docker/truenas/compose.yaml");
const compose = parse(readFileSync(file, "utf8"));
const app = compose.services["home-cms"];

describe("docker/truenas/compose.yaml", () => {
  it("uses a pinned GHCR image, not a moving tag", () => {
    expect(app.image).toMatch(/^ghcr\.io\/kyletaylored\/home-cms:\d+\.\d+\.\d+(-[\w.]+)?$|^ghcr\.io\/kyletaylored\/home-cms:1$/);
  });

  it("leaves every secret and install-specific value to fill in", () => {
    const values = [
      app.volumes[0].source,
      app.environment.JWT_SECRET,
      app.environment.NEXTAUTH_SECRET,
      app.environment.ENCRYPTION_KEY,
      app.environment.NEXTAUTH_URL,
    ];
    for (const value of values) expect(value).toMatch(/^\$\{[A-Z_]+:\?FILL IN [^}]+\}$/);
  });

  it("keeps the database in the mounted dataset", () => {
    expect(app.volumes[0].target).toBe("/app/data");
    expect(path.posix.dirname(app.environment.DATABASE_PATH)).toBe("/app/data");
  });

  // Same rules as TrueNAS's own check (truenas/apps_validation, portals.py): a portal that breaks them is dropped silently.
  it("sets the port in one place, for the published port and the Web UI button", () => {
    expect(compose["x-port"]).toBe(4663);
    expect(app.ports).toEqual([{ target: 3000, published: compose["x-port"] }]);
    expect(compose["x-portals"]).toEqual([
      { name: "Web UI", scheme: "http", host: "0.0.0.0", port: compose["x-port"], path: "/" },
    ]);
  });
});
