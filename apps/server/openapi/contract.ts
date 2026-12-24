import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import ts from "typescript";

// The checks behind `openapi:check` (check-spec.ts), kept free of process.exit and console output so
// contract.test.ts can run them against deliberate violations.

const HTTP_METHODS = ["get", "post", "put", "patch", "delete", "head", "options", "trace"];

// Routes that deliberately have no operation. `GET /openapi.json` serves the spec itself.
export const UNDOCUMENTED_ROUTES = ["GET /openapi.json"];

/** The HTTP methods a `route.ts` exports, however they are exported. */
export function exportedMethods(source: string, fileName = "route.ts"): string[] {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true);
  const names: string[] = [];

  const addBinding = (name: ts.BindingName) => {
    if (ts.isIdentifier(name)) names.push(name.text);
    else for (const element of name.elements) if (!ts.isOmittedExpression(element)) addBinding(element.name);
  };

  for (const statement of file.statements) {
    if (ts.isExportDeclaration(statement)) {
      if (statement.isTypeOnly) continue;
      // `export * from` and `export * as X from` hide which methods the route has.
      if (!statement.exportClause || !ts.isNamedExports(statement.exportClause)) {
        throw new Error(`${fileName}: export the HTTP methods by name; \`export *\` can't be checked against the spec`);
      }
      // `export { handler as GET }` — `name` is the exported name.
      for (const element of statement.exportClause.elements) if (!element.isTypeOnly) names.push(element.name.text);
      continue;
    }
    const modifiers = ts.canHaveModifiers(statement) ? ts.getModifiers(statement) : undefined;
    if (!modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)) continue;
    if (ts.isFunctionDeclaration(statement) && statement.name) names.push(statement.name.text);
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) addBinding(declaration.name);
    }
  }
  return names.filter((name) => name === name.toUpperCase() && HTTP_METHODS.includes(name.toLowerCase()));
}

/** `chores/[id]/complete` → `/chores/{id}/complete`; `(group)` folders are not part of the URL. */
export function specPath(routeFolder: string): string {
  const segments = routeFolder
    .split(/[\\/]/)
    .filter((segment) => segment && !/^\(.*\)$/.test(segment))
    .map((segment) => segment.replace(/^\[{1,2}(?:\.\.\.)?([^\]]+)\]{1,2}$/, "{$1}"));
  return `/${segments.join("/")}`;
}

/** Every `METHOD /path` that has a handler under `src/app/api`. */
export function routeOperations(apiDir: string): string[] {
  return readdirSync(apiDir, { recursive: true, encoding: "utf8" })
    .filter((file) => /(^|[\\/])route\.[jt]sx?$/.test(file))
    .flatMap((file) => {
      const folder = file.split(sep).slice(0, -1).join("/");
      const fullPath = join(apiDir, file);
      return exportedMethods(readFileSync(fullPath, "utf8"), relative(process.cwd(), fullPath)).map(
        (method) => `${method} ${specPath(folder)}`,
      );
    })
    .sort();
}

interface SpecDocument {
  paths?: Record<string, object>;
}

/** Every `METHOD /path` the spec documents. */
export function specOperations(document: SpecDocument): string[] {
  return Object.entries(document.paths ?? {})
    .flatMap(([path, item]) =>
      Object.keys(item)
        .filter((key) => HTTP_METHODS.includes(key))
        .map((method) => `${method.toUpperCase()} ${path}`),
    )
    .sort();
}

/** Mismatches between the handlers and the spec, as messages. Empty when they agree. */
export function coverageProblems(routes: string[], operations: string[]): string[] {
  const exempt = new Set(UNDOCUMENTED_ROUTES);
  return [
    ...routes
      .filter((route) => !operations.includes(route) && !exempt.has(route))
      .map((route) => `${route} has a route handler but no operation in openapi/paths/*.ts`),
    ...operations
      .filter((operation) => !routes.includes(operation))
      .map((operation) => `${operation} is in the spec but has no route handler under src/app/api`),
  ];
}

const normalize = (text: string) => text.replace(/\r\n/g, "\n");

/** Whether a committed file differs from its generated content, ignoring CRLF/LF. */
export function isStale(path: string, generated: string): boolean {
  return !existsSync(path) || normalize(readFileSync(path, "utf8")) !== normalize(generated);
}

/** The fields used from one entry of `oasdiff breaking -f json`. */
export interface BreakingChange {
  id: string;
  text: string;
  operation?: string;
  path?: string;
  fingerprint: string;
}

const describe = (change: BreakingChange) =>
  `${[change.operation, change.path].filter(Boolean).join(" ") || "components"}: ${change.text}`;

/** The line that acknowledges a change in breaking-changes.md, with the reason left to fill in. */
export const acknowledgementLine = (change: BreakingChange) =>
  `- \`${change.fingerprint}\` ${describe(change)}. Reason: `;

/**
 * The fingerprints acknowledged by lines this branch adds to breaking-changes.md. A line already on the
 * base acknowledged an earlier change, so it never covers a new one, and a line without a reason
 * doesn't count.
 */
export function acknowledgedFingerprints(log: string, baseLog: string): Set<string> {
  const earlier = new Set(normalize(baseLog).split("\n"));
  const fingerprints = normalize(log)
    .split("\n")
    .filter((line) => !earlier.has(line))
    .map((line) => /^- `([0-9a-f]{12})` .*\bReason: *\S/.exec(line)?.[1])
    .filter((fingerprint) => fingerprint !== undefined);
  return new Set(fingerprints);
}
