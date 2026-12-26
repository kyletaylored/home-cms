// A Markdown copy of every docs page, beside its HTML: /features/family/ is also /features/family/index.md.
import type { APIRoute, GetStaticPaths } from "astro";
import { getCollection, type CollectionEntry } from "astro:content";
import { markdownPath, toMarkdown } from "../lib/markdown";

export const getStaticPaths = (async () => {
  const entries = await getCollection("docs");
  return entries.map((entry) => ({ params: { path: markdownPath(entry.id).replace(/\.md$/, "") }, props: { entry } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ entry: CollectionEntry<"docs"> }> = ({ props, site }) =>
  new Response(toMarkdown(props.entry, site!), { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
