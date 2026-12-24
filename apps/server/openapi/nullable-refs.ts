type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null;

/**
 * zod-to-openapi writes a nullable named schema as `allOf: [{ $ref }, { type: ["object", "null"] }]`.
 * `allOf` needs every branch to match, so that schema can never be null: the generated types drop the
 * null, and oasdiff can't see a field become nullable. Rewrites it as `anyOf: [<the schema>, { type: "null" }]`.
 */
export function fixNullableRefs<T>(node: T): T {
  if (Array.isArray(node)) return node.map(fixNullableRefs) as T;
  if (!isObject(node)) return node;

  const fixed: Json = Object.fromEntries(Object.entries(node).map(([key, value]) => [key, fixNullableRefs(value)]));
  const { allOf, ...rest } = fixed;
  if (!Array.isArray(allOf)) return fixed as T;

  const isNullable = (branch: unknown) => isObject(branch) && Array.isArray(branch.type) && branch.type.includes("null");
  if (!allOf.some(isNullable)) return fixed as T;

  const branches = allOf
    .map((branch) => (isNullable(branch) ? { ...branch, type: "object" } : branch))
    // What is left of a plain `.nullable()` says nothing beyond the `$ref`.
    .filter((branch) => !(Object.keys(branch).length === 1 && branch.type === "object"));
  return { ...rest, anyOf: [branches.length === 1 ? branches[0] : { allOf: branches }, { type: "null" }] } as T;
}
