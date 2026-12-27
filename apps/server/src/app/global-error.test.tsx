import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { THEME } from "@home-cms/shared";
import GlobalError from "./global-error";

describe("the page shown when the whole app fails to load", () => {
  const html = renderToStaticMarkup(<GlobalError error={Object.assign(new Error("secret detail"), { digest: "abc123" })} reset={() => {}} />);

  it("uses the design system's light and dark colours", () => {
    for (const mode of ["light", "dark"] as const) {
      for (const role of ["background", "foreground", "mutedForeground"] as const) expect(html).toContain(THEME[mode][role]);
    }
  });

  it("shows the error code, not the error", () => {
    expect(html).toContain("abc123");
    expect(html).not.toContain("secret detail");
  });
});
