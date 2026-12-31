import { readFile, readdir, writeFile } from "node:fs/promises";

/** Takes pages search engines shouldn't list (`noindex`) out of the sitemap that Starlight's integration wrote. */
export function leaveOutOfSitemap(paths) {
  return {
    name: "home-cms-sitemap",
    hooks: {
      "astro:build:done": async ({ dir }) => {
        for (const file of (await readdir(dir)).filter((name) => /^sitemap-\d+\.xml$/.test(name))) {
          const xml = await readFile(new URL(file, dir), "utf8");
          const kept = xml.replace(/<url><loc>([^<]+)<\/loc>.*?<\/url>/gs, (url, address) =>
            paths.some((path) => address.endsWith(`/${path}`)) ? "" : url,
          );
          if (kept !== xml) await writeFile(new URL(file, dir), kept);
        }
      },
    },
  };
}
