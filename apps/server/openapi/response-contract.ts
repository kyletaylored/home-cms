import type { z } from "zod";
import "./registry"; // registers every operation
import { registry } from "./common";

interface JsonResponse {
  content?: { "application/json"?: { schema?: unknown } };
}

/** The documented JSON answers of an operation, by status. */
function documentedResponses(method: string, path: string): Record<string, JsonResponse> | null {
  for (const definition of registry.definitions) {
    if (definition.type !== "route") continue;
    const { route } = definition;
    if (route.method === method && route.path === path) return route.responses as Record<string, JsonResponse>;
  }
  return null;
}

/** The fields that parsing left out: the answer has them, and the spec doesn't. */
function undocumentedFields(answer: unknown, parsed: unknown, at: string): string[] {
  if (Array.isArray(answer) && Array.isArray(parsed)) {
    return answer.flatMap((item, i) => undocumentedFields(item, parsed[i], `${at}[${i}]`));
  }
  if (answer === null || typeof answer !== "object" || parsed === null || typeof parsed !== "object") return [];
  const known = parsed as Record<string, unknown>;
  return Object.entries(answer).flatMap(([key, value]) =>
    key in known ? undocumentedFields(value, known[key], `${at}.${key}`) : [`${at}.${key} isn't in the spec`],
  );
}

/** How a real JSON answer differs from the spec, as messages. Empty when it matches. Array positions become `[]`. */
export function responseProblems(method: string, path: string, status: number, answer: unknown): string[] {
  const responses = documentedResponses(method, path);
  if (!responses) return ["the operation isn't in the spec"];
  const response = responses[status];
  if (!response) return [`status ${status} isn't in the spec: ${JSON.stringify(answer).slice(0, 200)}`];
  const schema = response.content?.["application/json"]?.schema as z.ZodType | undefined;
  if (!schema) return [`status ${status} has no JSON answer in the spec`];
  const result = schema.safeParse(answer);
  const problems = result.success
    ? undocumentedFields(answer, result.data, "")
    : result.error.issues.map((issue) => `.${issue.path.join(".")}: ${issue.message}`);
  return [...new Set(problems.map((problem) => problem.replace(/\[\d+\]|\.\d+(?=[.:])/g, "[]")))];
}
