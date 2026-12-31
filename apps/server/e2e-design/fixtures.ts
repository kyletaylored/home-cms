import { existsSync } from "node:fs";
import path from "node:path";
import { test as base } from "@playwright/test";

const dist = path.resolve(process.env.SITE_DIST ?? "../site/dist");

/** Every section on the page, in order, from the same list the page uses. */
export { STYLEGUIDE_GROUPS } from "../../site/src/components/styleguide/sections-meta";

/** Answers requests for the site from its dist folder, and fails a test whose page logs an error or throws. */
export const test = base.extend<{ site: void }>({
  site: [
    async ({ context, page }, use) => {
      if (!existsSync(path.join(dist, "design/index.html"))) throw new Error(`No built site in ${dist}. Run: pnpm --filter site build`);
      await context.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (url.hostname !== "design.localhost") return route.abort();
        const wanted = path.join(dist, decodeURIComponent(url.pathname.replace(/^\/home-cms\//, "")));
        const file = url.pathname.endsWith("/") ? path.join(wanted, "index.html") : wanted;
        if (!file.startsWith(dist + path.sep) || !existsSync(file)) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ path: file });
      });
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await use();
      if (errors.length) throw new Error(`The page threw:\n${errors.join("\n")}`);
    },
    { auto: true },
  ],
});
export { expect } from "@playwright/test";
