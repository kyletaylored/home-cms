import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SearchResults } from "./search-results";

describe("SearchResults", () => {
  it("echoes the query and count", () => {
    const html = renderToStaticMarkup(
      <SearchResults query="pasta" count={2} noun="recipe">
        <ul />
      </SearchResults>,
    );
    expect(html).toContain("2 recipes for");
    expect(html).toContain("pasta");
  });

  it("singular count and no echo without a query", () => {
    expect(renderToStaticMarkup(<SearchResults query="soup" count={1} noun="recipe" />)).toContain("1 recipe for");
    expect(renderToStaticMarkup(<SearchResults query="" count={3} noun="recipe" />)).not.toContain("for");
  });

  it("names the query when nothing matches and shows the action", () => {
    const html = renderToStaticMarkup(
      <SearchResults query="xyz" count={0} noun="recipe" clearAction={<button type="button">Clear search</button>} />,
    );
    expect(html).toContain("No recipes match");
    expect(html).toContain("xyz");
    expect(html).toContain("Clear search");
  });

  it("shows a busy region while loading", () => {
    const html = renderToStaticMarkup(<SearchResults query="pa" count={0} noun="recipe" loading />);
    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain("No recipes");
  });
});
