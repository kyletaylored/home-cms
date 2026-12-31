import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import tailwindcss from "@tailwindcss/vite";
import react from "@astrojs/react";
import { satteri } from "@astrojs/markdown-satteri";
import { fileURLToPath } from "node:url";
import { DOCS_SECTIONS, REDIRECTS } from "./src/lib/docs-sections.mjs";
import { componentDocs } from "./integrations/component-docs.mjs";
import { leaveOutOfSitemap } from "./integrations/sitemap.mjs";
import { designTokens } from "./integrations/design-tokens.mjs";

// The design system page (src/pages/design.astro) renders the web app's real components, so "@/" points
// into apps/server/src the way it does there, and next/link becomes a plain anchor.
const serverSrc = fileURLToPath(new URL("../server/src", import.meta.url));
const nextLinkShim = fileURLToPath(new URL("./src/shims/next-link.tsx", import.meta.url));

// The address the site is served from. Canonical links, the sitemap and social tags are built from it.
// robots.txt is missing on purpose: the site lives under /home-cms/, and crawlers only read robots.txt at the root of
// the domain. The root of kyletaylored.com belongs to another repository.
const site = process.env.SITE_ORIGIN ?? "https://kyletaylored.com";

// GitHub Pages serves this repository under /<repo-name>/, so links and assets need a base.
const rawBase = process.env.SITE_BASE ?? "/home-cms/";
const base = rawBase.endsWith("/") ? rawBase : `${rawBase}/`;

// Astro doesn't add `base` to links written in Markdown, so `[Family](/features/family/)` would leave the site.
// Covers `[text](/path/)` links, not an href in a component.
const linksWithBase = {
  name: "links-with-base",
  link(node, ctx) {
    if (/^\/(?!\/)/.test(node.url) && !node.url.startsWith(base)) {
      ctx.setProperty(node, "url", base + node.url.slice(1));
    }
  },
};

export default defineConfig({
  site,
  base,
  trailingSlash: "always",
  // Astro adds the base to the old address but not to the new one.
  redirects: Object.fromEntries(
    Object.entries(REDIRECTS).map(([from, to]) => [from, to.startsWith("/") ? base + to.slice(1) : to]),
  ),
  markdown: { processor: satteri({ mdastPlugins: [linksWithBase] }) },
  integrations: [
    react(),
    starlight({
      title: "Home CMS",
      description: "A self-hosted family hub: calendar, meals, chores, rewards and lists.",
      favicon: "/favicon.svg",
      customCss: ["./src/styles/tokens.css", "./src/styles/base.css", "./src/styles/docs.css"],
      components: {
        Head: "./src/components/starlight/Head.astro",
        Header: "./src/components/starlight/Header.astro",
        EditLink: "./src/components/starlight/EditLink.astro",
        Footer: "./src/components/starlight/Footer.astro",
        MobileMenuFooter: "./src/components/starlight/MobileMenuFooter.astro",
      },
      expressiveCode: {
        themes: ["github-dark-default", "github-light-default"],
        styleOverrides: {
          borderRadius: "var(--radius-control)",
          borderColor: "var(--border)",
          codeBackground: "var(--card)",
          frames: {
            frameBoxShadowCssValue: "none",
            terminalBackground: "var(--card)",
            terminalTitlebarBackground: "var(--secondary)",
            terminalTitlebarBorderBottomColor: "var(--border)",
            editorBackground: "var(--card)",
            editorActiveTabBackground: "var(--card)",
            editorTabBarBackground: "var(--secondary)",
          },
        },
      },
      editLink: { baseUrl: "https://github.com/kyletaylored/home-cms/edit/main/apps/site/" },
      sidebar: [
        ...DOCS_SECTIONS.map(({ label, pages }) => ({ label, items: pages.map((slug) => ({ slug })) })),
        { label: "Design system", link: "/design/" },
      ],
    }),
    leaveOutOfSitemap(["design/preview/"]), // After Starlight, which adds the sitemap.
  ],
  vite: {
    plugins: [componentDocs(), designTokens(), tailwindcss()],
    resolve: {
      alias: [
        { find: /^@\//, replacement: `${serverSrc}/` },
        { find: /^next\/link$/, replacement: nextLinkShim },
      ],
      // Server components import react from apps/server; one copy keeps hooks working.
      dedupe: ["react", "react-dom"],
    },
  },
});
