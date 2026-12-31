import { readFileSync, readdirSync } from "node:fs";
import { relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { readComponentProps } from "./component-props.mjs";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const guideFile = at("../src/components/styleguide/component-guide.ts");
const examplesFile = at("../src/components/styleguide/component-examples.tsx");
const componentsDir = at("../../server/src/components/");
const id = "virtual:component-docs";

/** The guide is plain data, so its TypeScript is stripped and the module run. */
async function readGuide() {
  const js = ts.transpileModule(readFileSync(guideFile, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext },
  }).outputText;
  return (await import(`data:text/javascript;base64,${Buffer.from(js).toString("base64")}`)).COMPONENT_GUIDE;
}

const dedent = (text) => {
  const lines = text.split("\n");
  const indent = Math.min(...lines.slice(1).filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length));
  return Number.isFinite(indent) ? [lines[0], ...lines.slice(1).map((l) => l.slice(indent))].join("\n") : text;
};

/** Each example's own text, with only the imports it uses. */
function readExamples() {
  const source = ts.createSourceFile(examplesFile, readFileSync(examplesFile, "utf8").replaceAll("\r\n", "\n"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const imports = [];
  const examples = {};
  for (const statement of source.statements) {
    if (ts.isImportDeclaration(statement) && !statement.importClause?.isTypeOnly) {
      const names = statement.importClause.namedBindings.elements.filter((el) => !el.isTypeOnly).map((el) => el.name.text);
      imports.push({ names, from: statement.moduleSpecifier.text });
    }
    if (!ts.isVariableStatement(statement)) continue;
    const { name, initializer } = statement.declarationList.declarations[0];
    if (name.getText() !== "EXAMPLES") continue;
    for (const property of initializer.properties) {
      let body = property.initializer.body;
      if (ts.isParenthesizedExpression(body)) body = body.expression;
      const text = ts.isBlock(body)
        ? dedent(`\n${body.statements.map((s) => source.text.slice(s.getFullStart(), s.end).replace(/^\n/, "")).join("\n")}`).slice(1)
        : dedent(body.getText());
      const used = new Set();
      const visit = (node) => {
        if (ts.isIdentifier(node)) used.add(node.text);
        ts.forEachChild(node, visit);
      };
      visit(body);
      const needs = imports
        .map(({ names, from }) => ({ from, names: names.filter((n) => used.has(n)) }))
        .filter(({ names }) => names.length > 0)
        .map(({ names, from }) => {
          const line = `import { ${names.join(", ")} } from "${from}";`;
          return line.length <= 100 ? line : `import {\n${names.map((n) => `  ${n},`).join("\n")}\n} from "${from}";`;
        });
      examples[property.name.text] = [needs.join("\n"), text].filter(Boolean).join("\n\n");
    }
  }
  return examples;
}

async function build() {
  const guide = await readGuide();
  const entries = Object.entries(guide);
  const listed = new Set(entries.map(([, entry]) => entry.path));
  const unlisted = readdirSync(`${componentsDir}ui`)
    .filter((file) => /\.tsx$/.test(file) && !/\.test\./.test(file) && !listed.has(`components/ui/${file}`));
  if (unlisted.length) {
    throw new Error(`Design system page: add ${unlisted.join(", ")} (apps/server/src/components/ui) to component-guide.ts`);
  }
  for (const [key, entry] of entries) {
    const unknown = entry.related.filter((other) => !(other in guide));
    if (unknown.length) throw new Error(`Design system page: ${key} is related to ${unknown.join(", ")}, which has no entry`);
  }
  const built = entries.filter(([, entry]) => entry.status !== "planned");
  const props = readComponentProps(built.flatMap(([, { names, path }]) => names.map((name) => ({ name, path }))));
  const examples = readExamples();
  return Object.fromEntries(
    built.map(([key, { names }]) => [
      key,
      {
        code: examples[key],
        props: names.filter((n) => props[n].props.length > 0).map((n) => ({ of: n, props: props[n].props })),
        inherits: names.some((n) => props[n].inherits),
        className: props[names[0]].className,
      },
    ]),
  );
}

/**
 * `import docs from "virtual:component-docs"`: the props and example code of every component on the design system page,
 * read from the source, so the page can't disagree with the app.
 */
export function componentDocs() {
  let docs;
  return {
    name: "home-cms-component-docs",
    resolveId(source) {
      if (source === id) return `\0${id}`;
    },
    async load(resolved) {
      if (resolved !== `\0${id}`) return;
      docs ??= await build();
      return `export default ${JSON.stringify(docs)}`;
    },
    configureServer(server) {
      server.watcher.add(componentsDir);
      // A new or removed file counts too: the list of components in ui/ is checked against the guide.
      server.watcher.on("all", (event, file) => {
        if (!["add", "change", "unlink"].includes(event)) return;
        const inComponents = !relative(componentsDir, file).startsWith("..");
        if (!inComponents && file !== guideFile && file !== examplesFile) return;
        docs = undefined;
        for (const { moduleGraph } of Object.values(server.environments ?? {})) {
          const loaded = moduleGraph.getModuleById(`\0${id}`);
          if (loaded) moduleGraph.invalidateModule(loaded);
        }
        server.ws.send({ type: "full-reload" });
      });
    },
  };
}
