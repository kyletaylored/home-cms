import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import { GenerateForm } from "./generate-form";

describe("GenerateForm", () => {
  it("warns an admin and links to Settings when no AI key is configured", () => {
    const html = renderToStaticMarkup(
      <GenerateForm aiConfigured={false} aiProviderLabel="Gemini" isAdmin />,
    );
    expect(html).toContain("No Gemini API key configured");
    expect(html).toContain("Add an API key for Gemini in Settings");
    expect(html).toContain('href="/settings"');
    expect(html).toContain("disabled");
  });

  it("tells a non-admin to ask an admin without showing a Settings link", () => {
    const html = renderToStaticMarkup(
      <GenerateForm aiConfigured={false} aiProviderLabel="OpenAI" isAdmin={false} />,
    );
    expect(html).toContain("No OpenAI API key configured");
    expect(html).toContain("Ask an admin to add an API key for OpenAI in Settings");
    expect(html).not.toContain('href="/settings"');
  });

  it("hides the warning alert when an AI key is configured", () => {
    const html = renderToStaticMarkup(
      <GenerateForm aiConfigured aiProviderLabel="Gemini" isAdmin />,
    );
    expect(html).not.toContain("API key configured");
  });
});
