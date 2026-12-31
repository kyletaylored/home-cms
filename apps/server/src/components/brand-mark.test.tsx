import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { THEME } from "@home-cms/shared";
import { BrandMark } from "./brand-mark";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const shapes = (svg: string) => [...svg.matchAll(/ d="([^"]+)"/g)].map((match) => match[1]);

describe("BrandMark", () => {
  const mark = read("../../../site/src/assets/brand/mark.svg");

  it("has the same shapes as the logo file the icons are made from", () => {
    expect(shapes(mark)).toHaveLength(3);
    expect(shapes(renderToStaticMarkup(<BrandMark />))).toEqual(shapes(mark));
  });

  it("matches the app's and the site's browser tab icons", () => {
    expect(read("../app/icon.svg")).toBe(mark);
    expect(read("../../../site/public/favicon.svg")).toBe(mark);
  });

  it("has the theme background behind the mobile icon and splash screen", () => {
    const { expo } = JSON.parse(read("../../../mobile/app.json"));
    const [, splash] = expo.plugins.find((plugin: unknown) => Array.isArray(plugin) && plugin[0] === "expo-splash-screen");
    expect(splash.backgroundColor).toBe(THEME.light.background);
    expect(expo.android.adaptiveIcon.backgroundColor).toBe(THEME.light.background);
  });

  it("is hidden from screen readers", () => {
    expect(renderToStaticMarkup(<BrandMark />)).toContain('aria-hidden="true"');
  });
});
