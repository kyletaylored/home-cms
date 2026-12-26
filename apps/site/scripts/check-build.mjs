// Checks the built site: every internal link, anchor and image exists, and every page has the tags search needs.
// Runs at the end of `pnpm --filter site build`, so CI fails on a broken link.
import { readFile, readdir } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const files = (await readdir(dist, { recursive: true, withFileTypes: true }))
  .filter((file) => file.isFile())
  .map((file) => relative(dist, join(file.parentPath, file.name)).split(sep).join("/"));
const exists = new Set(files);
const html = new Map();
for (const file of files.filter((f) => f.endsWith(".html"))) html.set(file, await readFile(join(dist, file), "utf8"));

const decode = (text) => text.replaceAll("&amp;", "&").replaceAll("&#38;", "&");
const attr = (page, pattern) => page.match(pattern)?.[1];
const canonical = (page) => attr(page, /<link rel="canonical" href="([^"]+)"/);

const home = new URL(canonical(html.get("index.html")) ?? "https://missing.example/");
const problems = [];

/** The built file an address on this site points at, or null for other sites. */
function target(url, from) {
  const resolved = new URL(decode(url), new URL(from.replace(/index\.html$/, ""), home));
  if (resolved.origin !== home.origin) return null;
  if (!resolved.pathname.startsWith(home.pathname)) {
    // Another project on the same domain is fine as a full address, but "/path" forgot the base.
    return url.startsWith("/") ? { file: `outside ${home.pathname}`, hash: "" } : null;
  }
  const path = decodeURIComponent(resolved.pathname.slice(home.pathname.length));
  return { file: path === "" || path.endsWith("/") ? `${path}index.html` : path, hash: resolved.hash.slice(1) };
}

const titles = new Map();
for (const [file, page] of html) {
  if (/<meta http-equiv="refresh"/.test(page)) {
    const to = target(attr(page, /url=([^"]+)"/), file);
    if (to && (!exists.has(to.file) || (to.hash && !html.get(to.file)?.includes(`id="${to.hash}"`)))) {
      problems.push(`${file}: redirects to a missing page or heading`);
    }
    continue;
  }
  if (file === "404.html") continue; // Shown at any missing address, so it has none of its own.
  const visible = page.replace(/<script[\s\S]*?<\/script>|<code[\s\S]*?<\/code>/g, "");
  // The design system page shows broken images and sample links on purpose.
  const links = file === "design/index.html" ? [] : visible.matchAll(/\s(?:href|src)="([^"]+)"/g);
  for (const [, url] of links) {
    if (/^(mailto|tel|data|javascript):/.test(url)) continue;
    const to = target(url, file);
    if (!to) continue;
    if (!exists.has(to.file)) problems.push(`${file}: ${url} does not exist`);
    else if (to.hash && html.has(to.file) && !html.get(to.file).includes(`id="${decodeURIComponent(to.hash)}"`))
      problems.push(`${file}: ${url} has no such heading`);
  }

  const title = attr(page, /<title>([^<]+)<\/title>/);
  const required = {
    title,
    description: attr(page, /<meta name="description" content="([^"]+)"/),
    "canonical link": canonical(page),
    "social image": attr(page, /<meta property="og:image" content="([^"]+)"/),
  };
  for (const [name, value] of Object.entries(required)) if (!value) problems.push(`${file}: no ${name}`);
  const headings = visible.match(/<h1[\s>]/g)?.length ?? 0;
  if (headings !== 1 && file !== "design/index.html") problems.push(`${file}: ${headings} h1 headings`);
  if (titles.has(title)) problems.push(`${file}: same title as ${titles.get(title)}`);
  titles.set(title, file);
}

// Addresses that installed copies of the app, or the TrueNAS guide's icon step, point at. These can never move.
const permanent = [
  "self-hosting/docker-compose/#data-folder-errors",
  "self-hosting/docker-compose/#update-errors",
  "self-hosting/truenas-scale/",
  "home-cms-icon.png",
];
for (const url of permanent) {
  const { file, hash } = target(url, "index.html");
  if (!exists.has(file) || (hash && !html.get(file).includes(`id="${hash}"`))) {
    problems.push(`${url} is gone, but installed copies of Home CMS link to it`);
  }
}

// Markdown copies and llms.txt
for (const file of files.filter((f) => f.endsWith(".md") || f === "llms.txt")) {
  const text = (await readFile(join(dist, file), "utf8")).replace(/^\s*(```)[\s\S]*?^\s*```/gm, "");
  for (const [, url] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    const to = target(url, file);
    if (to && to.file !== "llms.txt" && !exists.has(to.file)) problems.push(`${file}: ${url} does not exist`);
  }
}

if (problems.length) {
  console.error(`\n${problems.length} problem(s) in the built site:\n${problems.map((p) => `  ${p}`).join("\n")}`);
  process.exit(1);
}
console.log(`Checked ${html.size} pages: links, anchors, images and metadata are fine.`);
