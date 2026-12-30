// The endpoint list on the API pages, read from the OpenAPI spec that the server generates from its code.
import spec from "../../../server/openapi/openapi.json";

interface Schema {
  $ref?: string;
  type?: string | string[];
  const?: unknown;
  enum?: unknown[];
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  additionalProperties?: boolean | Schema;
  oneOf?: Schema[];
  anyOf?: Schema[];
  allOf?: Schema[];
}
interface Content {
  content?: Record<string, { schema?: Schema }>;
}
interface Parameter {
  name: string;
  in: string;
  required?: boolean;
  description?: string;
  schema?: Schema;
}
interface Operation {
  operationId: string;
  tags?: string[];
  summary?: string;
  description?: string;
  security?: unknown[];
  parameters?: Parameter[];
  requestBody?: Content;
  responses: Record<string, Content & { description: string }>;
}
export interface Endpoint {
  id: string;
  method: string;
  path: string;
  summary: string;
  description?: string;
  needsToken: boolean;
  parameters: { name: string; type: string; required: boolean; description?: string }[];
  /** The request body, written like a TypeScript type. */
  body?: string;
  sendsForm: boolean;
  /** Each answer that isn't an error, with what is in its `data`. */
  answers: { status: string; description: string; data?: string }[];
  errors: string[];
}

const refName = (ref: string) => ref.split("/").at(-1)!;

/** A JSON Schema written like a TypeScript type. A shared shape is only named: SHAPES has what is in it. */
function typeText(schema: Schema | undefined, indent = ""): string {
  if (!schema) return "unknown";
  if (schema.$ref) return refName(schema.$ref);
  if (schema.const !== undefined) return JSON.stringify(schema.const);
  const options = schema.oneOf ?? schema.anyOf;
  if (options) return [...new Set(options.map((option) => typeText(option, indent)))].join(" | ");
  if (schema.allOf) return schema.allOf.map((part) => typeText(part, indent)).join(" & ");
  const types = [schema.type ?? []].flat();
  if (schema.enum) {
    const values = types.includes("null") ? new Set([...schema.enum, null]) : schema.enum;
    return [...values].map((value) => JSON.stringify(value)).join(" | ");
  }
  return types.map((type) => oneType(type, schema, indent)).join(" | ") || "unknown";
}

function oneType(type: string, schema: Schema, indent: string): string {
  if (type === "array") {
    const item = typeText(schema.items, indent);
    const isChoice = / [|&] /.test(item) && !(schema.items?.type === "object");
    return isChoice ? `(${item})[]` : `${item}[]`;
  }
  if (type !== "object") return type;
  const inner = `${indent}  `;
  const fields = Object.entries(schema.properties ?? {}).map(
    ([name, field]) => `${inner}${name}${schema.required?.includes(name) ? "" : "?"}: ${typeText(field, inner)}`,
  );
  if (typeof schema.additionalProperties === "object") {
    fields.push(`${inner}[key: string]: ${typeText(schema.additionalProperties, inner)}`);
  }
  return fields.length > 0 ? `{\n${fields.join("\n")}\n${indent}}` : "{}";
}

const jsonSchema = (content?: Content) => content?.content?.["application/json"]?.schema;

/** The shared shapes the endpoints name, by name. */
export const SHAPES = Object.entries(spec.components.schemas as unknown as Record<string, Schema>)
  .map(([name, schema]) => ({ name, text: typeText(schema) }))
  .sort((a, b) => a.name.localeCompare(b.name));

const METHODS = ["get", "post", "put", "patch", "delete"];
const byTag = new Map<string, Endpoint[]>();
for (const [path, item] of Object.entries(spec.paths as Record<string, Record<string, Operation>>)) {
  for (const method of METHODS) {
    const operation = item[method];
    if (!operation) continue;
    const tag = operation.tags?.[0] ?? "Other";
    const responses = Object.entries(operation.responses);
    const endpoint: Endpoint = {
      id: operation.operationId,
      method: method.toUpperCase(),
      path: `/api${path}`,
      summary: operation.summary ?? "",
      description: operation.description,
      needsToken: Boolean(operation.security?.length),
      parameters: (operation.parameters ?? []).map(({ name, schema, required, description }) => ({
        name,
        type: typeText(schema),
        required: Boolean(required),
        description,
      })),
      body: operation.requestBody && typeText(Object.values(operation.requestBody.content ?? {})[0]?.schema),
      sendsForm: Boolean(operation.requestBody?.content?.["multipart/form-data"]),
      answers: responses
        .filter(([status]) => Number(status) < 400)
        .map(([status, response]) => {
          const data = jsonSchema(response)?.properties?.data;
          return { status, description: response.description, data: data && typeText(data) };
        }),
      errors: responses.map(([status]) => status).filter((status) => Number(status) >= 400),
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

const codeBlock = (text: string) => `\`\`\`ts\n${text}\n\`\`\``;

const endpointAsMarkdown = (e: Endpoint) =>
  [
    `**\`${e.method} ${e.path}\`**: ${e.summary}${e.needsToken ? "" : ". No token needed"}`,
    e.description,
    e.parameters
      .map((p) => `- \`${p.name}: ${p.type}\`${p.required ? "" : " (optional)"}${p.description ? `. ${p.description}` : ""}`)
      .join("\n"),
    e.body && `${e.sendsForm ? "Form fields (multipart/form-data)" : "Request body"}:\n\n${codeBlock(e.body)}`,
    ...e.answers.map((a) => `Answer \`${a.status}\`: ${a.description}${a.data ? `\n\n${codeBlock(a.data)}` : ""}`),
    e.errors.length > 0 && `Errors: ${e.errors.join(", ")}`,
  ]
    .filter(Boolean)
    .join("\n\n");

export const endpointsAsMarkdown = (tag: string) => endpointsFor(tag).map(endpointAsMarkdown).join("\n\n");

export const shapesAsMarkdown = () => SHAPES.map(({ name, text }) => `**${name}**\n\n${codeBlock(text)}`).join("\n\n");
