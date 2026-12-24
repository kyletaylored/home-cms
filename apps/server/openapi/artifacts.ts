import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import openapiTS, { astToString } from "openapi-typescript";
import { stringify } from "yaml";
import { generateOpenApiDocument } from "./registry";

const openapiDir = dirname(fileURLToPath(import.meta.url));

const MOBILE_TYPES_HEADER = `// Generated from apps/server/openapi by \`pnpm --filter server openapi:generate\`. Do not edit.
/* eslint-disable */

`;

/**
 * Every file generated from the spec, with its content. `openapi:generate` writes them and
 * `openapi:check` compares them with what is committed, so the two can't disagree.
 */
export async function generateArtifacts() {
  const document = generateOpenApiDocument();
  const json = JSON.stringify(document, null, 2) + "\n";
  const mobileTypes = await openapiTS(json, {
    // A request field with a default may be left out, so it must stay optional.
    defaultNonNullable: false,
  });

  return {
    document,
    files: [
      { path: join(openapiDir, "openapi.json"), content: json },
      { path: join(openapiDir, "openapi.yaml"), content: stringify(document) },
      {
        path: join(openapiDir, "../../mobile/lib/api/schema.ts"),
        content: MOBILE_TYPES_HEADER + astToString(mobileTypes),
      },
    ],
  };
}
