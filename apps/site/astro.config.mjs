import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import tailwindcss from "@tailwindcss/vite";
import react from "@astrojs/react";
import { satteri } from "@astrojs/markdown-satteri";
import { fileURLToPath } from "node:url";
import { designTokens } from "./integrations/design-tokens.mjs";

// The design system page (src/pages/design.astro) renders the web app's real components, so "@/" points
// into apps/server/src the way it does there, and next/link becomes a plain anchor.
const serverSrc = fileURLToPath(new URL("../server/src", import.meta.url));
const nextLinkShim = fileURLToPath(new URL("./src/shims/next-link.tsx", import.meta.url));

// GitHub Pages serves a project repo (not a <user>.github.io repo) under
// /<repo-name>/, so the site needs `base` set for links and assets to
// resolve correctly once deployed. `site` is intentionally left unset —
// setting it activates Starlight's bundled @astrojs/sitemap integration,
// which currently throws on this project's custom (non-Starlight) landing
// page at src/pages/index.astro. Not worth carrying a broken build for a
// sitemap the PRD never asked for.
// Landing page components manually concatenate `${base}some/path/` (see
// src/components/landing/*.astro), so the trailing slash must always be
// present regardless of how it arrives from the environment.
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
  base,
  markdown: { processor: satteri({ mdastPlugins: [linksWithBase] }) },
  integrations: [
    react(),
    starlight({
      title: "Home CMS",
      description: "A self-hosted family hub: calendar, meals, chores, rewards and lists.",
      favicon: "/favicon.svg",
      customCss: ["./src/styles/tokens.css", "./src/styles/base.css", "./src/styles/docs.css"],
      components: {
        Header: "./src/components/starlight/Header.astro",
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
      sidebar: [
        {
          label: "Getting Started",
          items: [
            { label: "Introduction", slug: "getting-started/introduction" },
            { label: "Requirements", slug: "getting-started/requirements" },
            { label: "Quick Start", slug: "getting-started/quick-start" },
          ],
        },
        {
          label: "Self-Hosting",
          items: [
            { label: "Docker Compose", slug: "self-hosting/docker-compose" },
            { label: "Manual Install", slug: "self-hosting/manual" },
            { label: "Synology NAS", slug: "self-hosting/synology" },
            { label: "Unraid", slug: "self-hosting/unraid" },
            { label: "TrueNAS SCALE", slug: "self-hosting/truenas-scale" },
            { label: "Observability", slug: "self-hosting/observability" },
          ],
        },
        {
          label: "Mobile App",
          items: [
            { label: "Connecting", slug: "mobile-app/connecting" },
            { label: "iOS", slug: "mobile-app/ios" },
            { label: "Android", slug: "mobile-app/android" },
          ],
        },
        { label: "Features", items: [{ autogenerate: { directory: "features" } }] },
        { label: "API Reference", items: [{ autogenerate: { directory: "api" } }] },
        {
          label: "Contributing",
          items: [
            { label: "Contributor Setup", slug: "contributing/getting-started" },
            { label: "Cross-Platform Compatibility", slug: "contributing/cross-platform" },
          ],
        },
        {
          label: "Reference",
          items: [{ autogenerate: { directory: "reference" } }, { label: "Design system", link: "/design/" }],
        },
      ],
    }),
  ],
  vite: {
    plugins: [designTokens(), tailwindcss()],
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
