import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import { BulkFetchImagesButton } from "./bulk-fetch-images-button";

describe("BulkFetchImagesButton", () => {
  it("renders when Pexels key is configured, recipes are missing images, and user can manage", () => {
    const html = renderToStaticMarkup(
      <BulkFetchImagesButton hasPexelsKey missingCount={4} canManage />,
    );
    expect(html).toContain("Fetch missing images (4)");
    expect(html).toContain("min-h-(--touch-target)");
  });

  it("renders nothing when Pexels key is missing", () => {
    const html = renderToStaticMarkup(
      <BulkFetchImagesButton hasPexelsKey={false} missingCount={4} canManage />,
    );
    expect(html).toBe("");
  });

  it("renders nothing when no recipes are missing images", () => {
    const html = renderToStaticMarkup(
      <BulkFetchImagesButton hasPexelsKey missingCount={0} canManage />,
    );
    expect(html).toBe("");
  });

  it("renders nothing when user cannot manage recipes", () => {
    const html = renderToStaticMarkup(
      <BulkFetchImagesButton hasPexelsKey missingCount={4} canManage={false} />,
    );
    expect(html).toBe("");
  });
});
