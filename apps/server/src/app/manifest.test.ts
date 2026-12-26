import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { THEME } from "@home-cms/shared";
import manifest from "./manifest";

const PUBLIC_DIR = resolve(process.cwd(), "public");
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = readFileSync(filePath);
  expect(buf.subarray(0, 8).equals(PNG_SIGNATURE), `${filePath} must have valid PNG signature`).toBe(true);
  expect(buf.subarray(12, 16).toString("ascii"), `${filePath} must have IHDR chunk`).toBe("IHDR");
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

describe("PWA manifest", () => {
  it("returns required installability metadata with shared design tokens", () => {
    const m = manifest();
    expect(m.name).toBe("Home CMS");
    expect(m.short_name).toBe("Home CMS");
    expect(m.description).toBeTruthy();
    expect(m.id).toBe("/");
    expect(m.start_url).toBe("/");
    expect(m.scope).toBe("/");
    expect(m.display).toBe("standalone");
    expect(m.orientation).toBe("any");
    expect(m.background_color).toBe(THEME.light.background);
    expect(m.theme_color).toBe(THEME.light.background);
  });

  it("references existing PNG icons with exact matching dimensions", () => {
    const m = manifest();
    expect(m.icons).toBeDefined();
    const icons = m.icons!;

    expect(icons.some((i) => i.sizes === "192x192" && i.type === "image/png" && i.purpose === "any")).toBe(true);
    expect(icons.some((i) => i.sizes === "512x512" && i.type === "image/png" && i.purpose === "any")).toBe(true);
    expect(icons.some((i) => i.sizes === "512x512" && i.type === "image/png" && i.purpose === "maskable")).toBe(true);

    for (const icon of icons) {
      const filePath = resolve(PUBLIC_DIR, icon.src.replace(/^\//, ""));
      expect(existsSync(filePath), `missing icon file ${filePath}`).toBe(true);
      const dims = readPngDimensions(filePath);
      expect(`${dims.width}x${dims.height}`).toBe(icon.sizes);
    }
  });

  it("has a 180x180 touch icon for iPhone and iPad", () => {
    const applePath = resolve(process.cwd(), "src/app/apple-icon.png");
    expect(existsSync(applePath)).toBe(true);
    expect(readPngDimensions(applePath)).toEqual({ width: 180, height: 180 });
  });
});
