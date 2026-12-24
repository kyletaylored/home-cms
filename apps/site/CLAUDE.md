# apps/site

Astro 4 + Starlight site: custom marketing landing page plus a full documentation portal.

## Structure

- `src/pages/index.astro` — custom landing page (NOT a Starlight doc, no Starlight layout wrapper)
- `src/content/docs/**` — Starlight-managed MDX documentation
- `src/components/landing/**` — landing page sections (Hero, Features, HowItWorks, SelfHostingCTA, MobileSection, SiteFooter)
- `src/components/shared/CodeBlock.astro` — shared code block component
- `src/pages/design.astro` + `src/components/styleguide/**` — the design system page (see root `DESIGN.md`).
  It is a React island that renders the web app's real components: `astro.config.mjs` aliases `@/` to
  `apps/server/src` and `next/link` to `src/shims/next-link.tsx`, and `src/styles/styleguide.css` loads
  the app's own `globals.css` theme. Specimens may only use client-safe app code.
- `astro.config.mjs` — Starlight sidebar structure + Tailwind integration

## Rules

- Every docs page needs frontmatter `title` + `description`, an intro paragraph, and (for technical pages) at least one code block
- Every command readers run needs a Windows equivalent when it differs there: use synced tabs (`<Tabs syncKey="os">`),
  and `src/components/docs/GenerateKey.astro` for random keys. PowerShell commands must work in Windows PowerShell 5.1
- No placeholder content — NAS guides and API reference pages must be complete and accurate
- API reference content must mirror the API endpoint table in the root PRD exactly
