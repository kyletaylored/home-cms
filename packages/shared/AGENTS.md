# @home-cms/shared

Zod schemas, TypeScript types, and constants shared between `apps/server` and `apps/mobile`.

## Rules

- Zero platform-specific imports (no `next/*`, no `react-native/*`, no `node:*` APIs beyond what runs in any JS runtime)
- Every exported type should be inferred from either a Drizzle schema (re-exported) or a Zod schema (`z.infer<...>`)
- Build with `pnpm --filter @home-cms/shared build` (tsup, ESM + CJS + `.d.ts`)
- Any consumer-facing addition (new constant, new schema) must be exported from `src/index.ts`
