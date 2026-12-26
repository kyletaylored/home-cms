# apps/site

Astro 7 + Starlight: the marketing pages and the documentation, served under `/home-cms/`.

## Structure

- `src/pages/index.astro` and `src/components/landing/**`: the landing page. Marketing pages use `src/layouts/Page.astro`
- `src/content/docs/**`: the documentation (Starlight, MDX)
- `src/components/site/**`: the logo, header, footer, navigation and theme switch. Every page uses these, docs included
- `src/components/starlight/**`: puts those components into Starlight's header, footer and phone menu
- `src/styles/`: `tokens.css` (filled in from `packages/shared/src/design.ts` at build time), `base.css` (all pages),
  `site.css` (Tailwind, marketing pages only), `docs.css` (Starlight on the shared tokens)
- `src/assets/screens/`: screenshots of the app on its demo data. `pnpm --filter server e2e:screens` writes them; show
  one with `src/components/site/Screen.astro`
- `src/pages/design.astro` + `src/components/styleguide/**`: the design system page (see root `DESIGN.md`).
  It is a React island that renders the web app's real components: `astro.config.mjs` aliases `@/` to
  `apps/server/src` and `next/link` to `src/shims/next-link.tsx`, and `src/styles/styleguide.css` loads
  the app's own `globals.css` theme. Specimens may only use client-safe app code.
- `astro.config.mjs`: the docs sidebar and integrations

## Rules

- The marketing pages set the look, and the docs follow it. Never write a colour, radius or font here: use the tokens.
  Change the header, footer or logo in `src/components/site/`, never for one kind of page
- Links in components go through `href()` from `src/lib/site.ts`, which adds the base path. Markdown links start with `/`
- Every docs page needs frontmatter `title` + `description`, an intro paragraph, and (for technical pages) at least one code block
- Every command readers run needs a Windows equivalent when it differs there: use synced tabs (`<Tabs syncKey="os">`),
  and `src/components/docs/GenerateKey.astro` for random keys. PowerShell commands must work in Windows PowerShell 5.1
- No placeholder content — NAS guides and API reference pages must be complete and accurate
- API reference content must mirror the API endpoint table in the root PRD exactly
- Images are local, have alt text and go through `astro:assets`. No stock photos and no real household data
