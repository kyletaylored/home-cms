// `pnpm --filter server openapi:check`: fails when the committed spec (or the mobile types generated
// from it) is stale, or when the spec and the route handlers don't cover each other.
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { generateArtifacts } from "./artifacts";
import { coverageProblems, isStale, routeOperations, specOperations } from "./contract";

const apiDir = join(dirname(fileURLToPath(import.meta.url)), "../src/app/api");

const { document, files } = await generateArtifacts();
const operations = specOperations(document);

const problems = [
  ...files
    .filter(({ path, content }) => isStale(path, content))
    .map(({ path }) => `${relative(process.cwd(), path)} is stale: run \`pnpm --filter server openapi:generate\` and commit it`),
  ...coverageProblems(routeOperations(apiDir), operations),
];

if (problems.length > 0) {
  console.error(`The API contract is out of sync:\n${problems.map((problem) => `  - ${problem}`).join("\n")}`);
  process.exit(1);
}
console.log(`The spec is up to date and matches the routes (${operations.length} operations).`);
