import { NextResponse } from "next/server";
import openApiDocument from "../../../../openapi/openapi.json";

// Publicly readable, like /api/health — an API contract isn't sensitive, and
// tools (Postman, Swagger UI, codegen) need to fetch it without a token.
//
// Serves the checked-in openapi.json directly rather than importing
// openapi/registry.ts and calling generateOpenApiDocument() at request
// time. That path re-runs the whole Zod-to-OpenAPI registration (every
// registerPath call, every extendZodWithOpenApi-dependent .openapi() call)
// inside whatever bundle Next builds for this route — and Next's
// build-time module bundling for this one route resolves a second,
// separate instance of `zod` from the one openapi/common.ts extended,
// so z.ZodType#openapi() throws "is not a function" during
// `next build`'s page-data collection step. Importing the static JSON
// file instead means this route has zero Zod involvement at runtime, so
// there's no bundler module-identity to get wrong. `pnpm
// --filter server openapi:generate` (root AGENTS.md rule 9) is the only
// thing that ever re-runs the Zod-based generator, and it must be re-run
// and committed alongside any route change — exactly the existing policy,
// just enforced by "regenerate the file" instead of "regenerate on every
// request."
export async function GET() {
  return NextResponse.json(openApiDocument);
}
