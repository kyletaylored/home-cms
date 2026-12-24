import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

import { RouteError } from "./route-error";

const failure = (digest?: string) => Object.assign(new Error("SQLITE_ERROR: no such table: recipes"), { digest });

describe("RouteError", () => {
  beforeEach(() => refresh.mockReset());

  it("never shows the error's own message", () => {
    const html = renderToStaticMarkup(<RouteError title="Couldn't load recipes" error={failure()} reset={() => {}} />);
    expect(html).toContain('role="alert"');
    expect(html).toContain("load recipes");
    expect(html).not.toContain("SQLITE_ERROR");
    expect(html).not.toContain("Error code");
  });

  it("shows the digest as an error code when there is one", () => {
    const html = renderToStaticMarkup(<RouteError title="Oops" error={failure("2338184127")} reset={() => {}} />);
    expect(html).toContain("Error code: 2338184127");
  });

  it("Try again refetches the page and clears the error", () => {
    const reset = vi.fn();
    const panel = RouteError({ title: "Oops", error: failure(), reset }) as ReactElement<{
      actions: ReactElement<{ children: [unknown, ReactElement<{ onClick: () => void }>] }>;
    }>;
    panel.props.actions.props.children[1].props.onClick();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
