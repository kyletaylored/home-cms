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
- `src/lib/docs-sections.mjs`: the docs sidebar, in order. The sidebar and `llms.txt` both come from it
- `src/components/site/SharedMeta.astro` (every page), `PageMeta.astro` (marketing pages) and
  `src/components/starlight/Head.astro` (docs): titles, social image and structured data
- `src/pages/[...path].md.ts` and `src/pages/llms.txt.ts`: every docs page as Markdown, and an index of them
- `scripts/check-build.mjs`: runs at the end of `build` and fails it on a broken link, anchor or image, a missing
  title, description or social image, or two pages with the same title
- `scripts/brand-assets.mjs` (`pnpm --filter site brand`): makes the favicons and `public/social.png` from
  `src/assets/brand/`. Run it again after changing the logo or that screenshot, and commit the results
- `astro.config.mjs`: integrations

## Rules

- The marketing pages set the look, and the docs follow it. Never write a colour, radius or font here: use the tokens.
  Change the header, footer or logo in `src/components/site/`, never for one kind of page
- Links in components go through `href()` from `src/lib/site.ts`, which adds the base path. Markdown links start with `/`
- Every docs page needs a `title`, a `description` of its own, and a first sentence that says what it covers
- Every command readers run needs a Windows equivalent when it differs there: use synced tabs (`<Tabs syncKey="os">`),
  and `src/components/docs/GenerateKey.astro` for random keys. PowerShell commands must work in Windows PowerShell 5.1
- No placeholder content — NAS guides and API reference pages must be complete and accurate
- The API endpoint lists come from `apps/server/openapi/openapi.json` (`src/components/docs/ApiEndpoints.astro`). A new
  tag in the spec needs a heading in `src/content/docs/api/endpoints.mdx`
- Moving or merging a docs page needs an entry in `REDIRECTS` in `src/lib/docs-sections.mjs`. Never remove one, and never
  move an address in the `permanent` list in `scripts/check-build.mjs`: installed copies of the app link to them
- The docs are for people who use or run Home CMS. Plans, proposals and evaluations go in `docs/history/`
- A new MDX component used in the docs needs a plain Markdown form in `src/lib/markdown.ts`; the build says so
- Structured data describes only what the page shows. No ratings, user counts or claims we can't back up
- Images are local, have alt text and go through `astro:assets`. No stock photos and no real household data
