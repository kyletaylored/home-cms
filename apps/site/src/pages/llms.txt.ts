// An index of the docs for AI tools, in the format proposed at https://llmstxt.org (v2.1). It is a proposal: some
// coding agents read it, and Google Search says it does not. Built from the sidebar, so it needs no upkeep.
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { DOCS_SECTIONS } from "../lib/docs-sections.mjs";
import { API_TAGS } from "../lib/api-endpoints";
import { markdownPath } from "../lib/markdown";
import { REPO_URL, SITE_DESCRIPTION, SITE_NAME, href } from "../lib/site";

export const GET: APIRoute = async ({ site }) => {
  const docs = new Map((await getCollection("docs")).map((entry) => [entry.id, entry.data]));
  const sections = DOCS_SECTIONS.map(({ label, pages }) => {
    const items = pages.map((id) => {
      const data = docs.get(id);
      if (!data) throw new Error(`src/lib/docs-sections.mjs lists ${id}, which is not a docs page`);
      return `- [${data.title}](${markdownPath(id)}): ${data.description}`;
    });
    return `## ${label}\n\n${items.join("\n")}`;
  });
  const listed = new Set(DOCS_SECTIONS.flatMap(({ pages }) => pages));
  const missing = [...docs.keys()].filter((id) => !listed.has(id));
  if (missing.length) throw new Error(`Add these docs pages to src/lib/docs-sections.mjs: ${missing.join(", ")}`);
  const endpoints = (await getCollection("docs")).find((entry) => entry.id === "api/endpoints")?.body ?? "";
  const undocumented = API_TAGS.filter((tag) => !endpoints.includes(`tag="${tag}"`));
  if (undocumented.length) throw new Error(`Add to src/content/docs/api/endpoints.mdx: ${undocumented.join(", ")}`);
  const text = `# ${SITE_NAME}

> ${SITE_DESCRIPTION}

Base URL: ${new URL(href(), site)}

Home CMS is open source under the MIT license and in beta. It ships as one Docker image that serves the web app and a
REST API, and keeps its data in SQLite. A running server describes its own API at \`/api/openapi.json\`.

${sections.join("\n\n")}

## Source

- [Repository](${REPO_URL}): code, issues and releases
- [OpenAPI spec](https://raw.githubusercontent.com/kyletaylored/home-cms/main/apps/server/openapi/openapi.json): every REST endpoint, generated from the code
`;
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
