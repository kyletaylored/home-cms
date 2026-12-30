import type { CollectionEntry } from "astro:content";
import { href } from "./site";
import trueNasCompose from "../../../../docker/truenas/compose.yaml?raw";
import { endpointsAsMarkdown, shapesAsMarkdown } from "./api-endpoints";
import { OPENSSL, POWERSHELL } from "../components/docs/generate-key";

/** The address of a docs page's Markdown copy, relative to the site root: "features/family/index.md". */
export const markdownPath = (id: string) => `${id}/index.md`;

const generateKey = [
  "Linux, macOS or NAS:",
  "```bash\n" + OPENSSL + "\n```",
  "Windows (PowerShell):",
  "```powershell\n" + POWERSHELL + "\n```",
].join("\n\n");

/** MDX components used in the docs, as plain Markdown. A page that uses another one fails the build: add it here. */
function plainComponents(line: string): string {
  return line
    .replace(/^\s*<Aside(?:\s[^>]*?title="([^"]+)")?[^>]*>\s*$/, (_, title) => `**${title ?? "Note"}:**`)
    .replace(/^\s*<TabItem label="([^"]+)">\s*$/, "**$1:**")
    .replace(/^\s*<\/?(?:Aside|Tabs|TabItem|Steps|CardGrid)(?:\s[^>]*)?>\s*$/, "")
    .replace(/^\s*<GenerateKey \/>\s*$/, generateKey)
    .replace(/^\s*<ApiEndpoints tag="([^"]+)" \/>\s*$/, (_, tag) => endpointsAsMarkdown(tag))
    .replace(/^\s*<ApiShapes \/>\s*$/, shapesAsMarkdown)
    .replace(/^\s*<Code code=\{compose\}[^>]*\/>\s*$/, "```yaml\n" + trueNasCompose.trimEnd() + "\n```")
    .replace(/^:::(\w+)(?:\[(.+)\])?\s*$/, (_, kind, title) => `**${title ?? kind[0].toUpperCase() + kind.slice(1)}:**`)
    .replace(/^:::\s*$/, "");
}

/** A docs page as Markdown for people and tools that read text: no imports or components, and full addresses. */
export function toMarkdown(entry: CollectionEntry<"docs">, site: URL): string {
  let fence = "";
  const lines = (entry.body ?? "").split(/\r?\n/).map((line) => {
    const [, marker, info] = line.match(/^\s*(`{3,}|~{3,})(.*)$/) ?? [];
    if (fence) {
      if (marker?.startsWith(fence) && !info.trim()) fence = "";
      return line;
    }
    if (marker) {
      fence = marker;
      return line;
    }
    if (/^import .+ from .+;?$/.test(line)) return "";
    if (/^!\[.*\]\(\.\.?\//.test(line)) return ""; // screenshots
    const plain = plainComponents(line).replace(
      /\]\(\/([^)#\s]*?)\/?(#[^)\s]*)?\)/g,
      (_, path: string, hash = "") =>
        `](${new URL(href(/^(design|demo)?$/.test(path) ? `${path}/` : markdownPath(path)), site)}${hash})`,
    );
    if (/^\s*<\/?[A-Z]/.test(plain)) {
      throw new Error(`${entry.id}: no Markdown version of "${plain.trim()}". Add it to src/lib/markdown.ts.`);
    }
    return plain;
  });
  const body = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return `# ${entry.data.title}\n\n> ${entry.data.description}\n\n${body}\n`;
}
