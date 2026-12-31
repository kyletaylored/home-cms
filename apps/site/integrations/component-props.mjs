import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const serverRoot = fileURLToPath(new URL("../../server/", import.meta.url));
const srcRoot = join(serverRoot, "src/").replaceAll("\\", "/");

const clean = (text) => text.replace(/import\("[^"]*"\)\./g, "").replace(/React\./g, "").replace(/\s+/g, " ").replace(/^\((.*)\)$/, "$1");

function defaultsOf(node) {
  // The component function, inside forwardRef or on its own: its first parameter's `{ size = "md" }` defaults.
  const found = {};
  const visit = (n) => {
    if ((ts.isArrowFunction(n) || ts.isFunctionExpression(n) || ts.isFunctionDeclaration(n)) && n.parameters[0]) {
      const pattern = n.parameters[0].name;
      if (ts.isObjectBindingPattern(pattern)) {
        for (const el of pattern.elements) {
          if (el.initializer) found[(el.propertyName ?? el.name).getText()] = el.initializer.getText().replace(/\s+/g, " ");
        }
      }
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return found;
}

/** The default of a cva variant, which is written beside the variants and not in the function. */
function variantDefault(declaration, name) {
  let node = declaration;
  while (node && !(ts.isCallExpression(node) && node.expression.getText() === "cva")) node = node.parent;
  const options = node?.arguments[1];
  if (!options || !ts.isObjectLiteralExpression(options)) return undefined;
  const defaults = options.properties.find((p) => p.name?.getText() === "defaultVariants")?.initializer;
  return defaults?.properties.find((p) => p.name?.getText() === name)?.initializer.getText();
}

/**
 * Reads the props of the web app's components with the TypeScript compiler, so the tables on the design system page
 * can't disagree with the code. Props that come from React or Radix are left out and only counted as `inherits`.
 */
export function readComponentProps(wanted) {
  const config = ts.readConfigFile(join(serverRoot, "tsconfig.json"), ts.sys.readFile).config;
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, serverRoot);
  const fileOf = (path) => join(srcRoot, path).replaceAll("\\", "/");
  const missing = [...new Set(wanted.map((w) => w.path))].filter((path) => !existsSync(fileOf(path)));
  if (missing.length) throw new Error(`Design system page: no such file in apps/server/src: ${missing.join(", ")}`);
  const program = ts.createProgram([...new Set(wanted.map((w) => fileOf(w.path)))], { ...options, noEmit: true, incremental: false });
  const checker = program.getTypeChecker();
  const out = {};
  for (const { path, name } of wanted) {
    const source = program.getSourceFile(fileOf(path));
    const symbol = checker.getExportsOfModule(checker.getSymbolAtLocation(source)).find((s) => s.name === name);
    if (!symbol) throw new Error(`Design system page: ${path} has no export named ${name}`);
    const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
    const declaration = target.valueDeclaration ?? target.declarations[0];
    const type = checker.getTypeOfSymbolAtLocation(target, source);
    const signature = type.getCallSignatures()[0];
    const param = signature?.getParameters()[0];
    const props = [];
    let inherits = false;
    let className = false;
    const takesObject = param && /^[A-Z]|^toast$/.test(name);
    if (param && !takesObject) {
      // A plain function, such as memberFill(color).
      const type = checker.typeToString(checker.getTypeOfSymbolAtLocation(param, source));
      props.push({ name: param.name, type: clean(type), required: true, note: "" });
    }
    if (takesObject) {
      const defaults = defaultsOf(declaration);
      const propsType = checker.getTypeOfSymbolAtLocation(param, source);
      const members = propsType.isUnion()
        ? [...new Map(propsType.types.flatMap((t) => t.getProperties()).map((p) => [p.name, p])).values()]
        : propsType.getProperties();
      for (const prop of members) {
        // One of the app's own, even if HTML has a property of the same name (a toast's title).
        const own = prop.declarations?.find((d) => d.getSourceFile().fileName.startsWith(srcRoot));
        if (!own) { inherits ||= !["key", "ref"].includes(prop.name); continue; }
        if (prop.name === "className") {
          className = true;
          continue;
        }
        const optional = Boolean(prop.flags & ts.SymbolFlags.Optional);
        const propType = checker.getTypeOfSymbolAtLocation(prop, source);
        const written = own.type;
        // A union of plain strings is worth spelling out; anything else reads best the way it was written.
        const parts = propType.isUnion() ? propType.types.filter((t) => !(t.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null))) : [];
        const text = parts.length > 1 && parts.every((t) => t.isStringLiteral())
          ? parts.map((t) => `"${t.value}"`).join(" | ")
          : written ? written.getText() : checker.typeToString(checker.getNonNullableType(propType));
        props.push({
          name: prop.name,
          type: clean(text),
          required: !optional,
          default: defaults[prop.name] ?? variantDefault(own, prop.name),
          note: ts.displayPartsToString(prop.getDocumentationComment(checker)).replace(/\s+/g, " ").replaceAll("`", ""),
        });
      }
      props.sort((a, b) => Number(b.required) - Number(a.required));
    }
    out[name] = { props, inherits, className };
  }
  return out;
}
