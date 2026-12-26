// The endpoint list on the API pages, read from the OpenAPI spec that the server generates from its code.
import spec from "../../../server/openapi/openapi.json";

interface Operation {
  tags?: string[];
  summary?: string;
  security?: unknown[];
}
export interface Endpoint {
  method: string;
  path: string;
  summary: string;
  needsToken: boolean;
}

const METHODS = ["get", "post", "put", "patch", "delete"];
const byTag = new Map<string, Endpoint[]>();
for (const [path, item] of Object.entries(spec.paths as Record<string, Record<string, Operation>>)) {
  for (const method of METHODS) {
    const operation = item[method];
    if (!operation) continue;
    const tag = operation.tags?.[0] ?? "Other";
    const endpoint = {
      method: method.toUpperCase(),
      path: `/api${path}`,
      summary: operation.summary ?? "",
      needsToken: Boolean(operation.security?.length),
    };
    byTag.set(tag, [...(byTag.get(tag) ?? []), endpoint]);
  }
}

export const API_TAGS = [...byTag.keys()];

export function endpointsFor(tag: string): Endpoint[] {
  const endpoints = byTag.get(tag);
  if (!endpoints) throw new Error(`The OpenAPI spec has no "${tag}" endpoints. It has: ${API_TAGS.join(", ")}`);
  return endpoints;
}

export const endpointsAsMarkdown = (tag: string) =>
  [
    "| Endpoint | What it does |",
    "| --- | --- |",
    ...endpointsFor(tag).map((e) => `| \`${e.method} ${e.path}\` | ${e.summary}${e.needsToken ? "" : ". No token needed"} |`),
  ].join("\n");
