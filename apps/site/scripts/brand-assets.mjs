// Renders the icons and the social image from the SVGs in src/assets/brand and a screenshot of the app: the site's
// favicon, touch icon and TrueNAS icon, the web app's tab and install icons, and the mobile app's icons and splash image.
// Run after changing one of those: pnpm --filter site brand
// The text in the SVGs is outlined DM Sans, so no font has to be installed.
import { copyFile, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { THEME } from "@home-cms/shared";

// sharp comes with Astro.
const sharp = createRequire(createRequire(import.meta.url).resolve("astro/package.json"))("sharp");
const brand = (file) => fileURLToPath(new URL(`../src/assets/brand/${file}`, import.meta.url));
const screens = (file) => fileURLToPath(new URL(`../src/assets/screens/${file}`, import.meta.url));
const out = (file) => fileURLToPath(new URL(`../public/${file}`, import.meta.url));
const web = (file) => fileURLToPath(new URL(`../../server/src/app/${file}`, import.meta.url));
const webPublic = (file) => fileURLToPath(new URL(`../../server/public/${file}`, import.meta.url));
const mobile = (file) => fileURLToPath(new URL(`../../mobile/assets/images/${file}`, import.meta.url));

const svg = (file, width) => sharp(brand(file), { density: 600 }).resize({ width }).png().toBuffer();

await copyFile(brand("mark.svg"), out("favicon.svg"));
await copyFile(brand("mark.svg"), web("icon.svg"));
await sharp(await svg("mark.svg", 96)).toFile(out("favicon-96x96.png"));
// Square icons with a background, for places that crop or don't say what is behind them. TrueNAS installs link to
// home-cms-icon.png, so keep its name.
// The maskable icon's mark is smaller: only the middle 80% circle is sure to show, whatever shape Android cuts out.
for (const [file, size, scale = 0.7] of [
  [out("apple-touch-icon.png"), 180],
  [web("apple-icon.png"), 180],
  [webPublic("icons/icon-192.png"), 192],
  [webPublic("icons/icon-512.png"), 512],
  [webPublic("icons/icon-maskable-512.png"), 512, 0.54],
  [out("home-cms-icon.png"), 512],
  [mobile("icon.png"), 1024],
]) {
  await sharp({ create: { width: size, height: size, channels: 3, background: THEME.light.background } })
    .composite([{ input: await svg("mark.svg", Math.round(size * scale)), gravity: "centre" }])
    .png()
    .toFile(file);
}

// The mobile app's other images are transparent: apps/mobile/app.json sets the colour behind them.
const onClear = (input, size, name) =>
  sharp({ create: { width: size, height: size, channels: 4, background: "#0000" } })
    .composite([{ input, gravity: "centre" }])
    .png()
    .toFile(mobile(name));
await sharp(await svg("mark.svg", 48)).toFile(mobile("favicon.png"));
// Android crops the adaptive icon to a circle or another shape. The middle 61% always shows, corners included.
await onClear(await svg("mark.svg", 460), 1024, "android-icon-foreground.png");
await onClear(await svg("mark.svg", 360), 1024, "splash-icon.png");
// Themed icons use only the opacity, so the sprout is a hole in the house.
const markSource = await readFile(brand("mark.svg"), "utf8");
const only = (...parts) =>
  sharp(Buffer.from(markSource.replace(/<path class="(\w+)"[^>]*>/g, (path, part) => (parts.includes(part) ? path : ""))), {
    density: 600,
  })
    .resize({ width: 460 })
    .png()
    .toBuffer();
const cutOut = await sharp(await only("house"))
  .composite([{ input: await only("stem", "sprout"), blend: "dest-out" }])
  .png()
  .toBuffer();
await onClear(cutOut, 1024, "android-icon-monochrome.png");

// Social image: 1200 by 630, the shape Facebook, LinkedIn, Slack and others show in full.
const rounded = (width, height) =>
  Buffer.from(`<svg width="${width}" height="${height}"><rect width="${width}" height="${height}" rx="18" fill="#fff"/></svg>`);
const shot = await sharp(screens("chores-375.jpg"))
  .resize({ width: 330 })
  .extract({ left: 0, top: 0, width: 330, height: 560 })
  .composite([{ input: rounded(330, 560), blend: "dest-in" }])
  .png()
  .toBuffer();
const frame = Buffer.from(
  `<svg width="332" height="562"><rect x="0.5" y="0.5" width="331" height="561" rx="19" fill="none" stroke="#1e1a15" stroke-opacity="0.18"/></svg>`,
);
await sharp({ create: { width: 1200, height: 630, channels: 3, background: THEME.light.background } })
  .composite([
    { input: await svg("mark.svg", 64), left: 80, top: 78 },
    { input: await svg("wordmark.svg", 214), left: 162, top: 94 },
    { input: await svg("social-text.svg", 620), left: 80, top: 196 },
    { input: shot, left: 780, top: 72 },
    { input: frame, left: 779, top: 71 },
  ])
  .png({ palette: true, quality: 90 })
  .toFile(out("social.png"));
