import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Button } from "./button";
import { Input } from "./input";
import { Switch } from "./switch";
import { Slider } from "./slider";
import { ColorPicker } from "./color-picker";
import { IconPicker } from "./icon-picker";
import { EmptyState } from "../empty-state";

describe("control states", () => {
  it("buttons press with a scale and keep the focus ring", () => {
    const html = renderToStaticMarkup(<Button>Save</Button>);
    expect(html).toContain("active:scale-[0.97]");
    expect(html).toContain("focus-visible:ring-2");
  });

  it("input supports invalid, disabled and read-only", () => {
    const html = renderToStaticMarkup(<Input aria-label="Name" aria-invalid readOnly disabled />);
    expect(html).toContain("aria-invalid:border-destructive");
    expect(html).toMatch(/readOnly=""|readonly=""/i);
    expect(html).toContain("disabled");
  });

  it("switch shows invalid; slider dims when disabled", () => {
    expect(renderToStaticMarkup(<Switch aria-label="x" aria-invalid />)).toContain("aria-invalid:border-destructive");
    expect(renderToStaticMarkup(<Slider aria-label="x" disabled />)).toContain("data-[disabled]:opacity-50");
  });

  it("pickers disable their trigger and expose a focus ring", () => {
    const color = renderToStaticMarkup(<ColorPicker value="#4c78a6" onChange={() => {}} disabled />);
    expect(color).toMatch(/<button[^>]*disabled/);
    expect(color).toContain("focus-visible:ring-2");
    const icon = renderToStaticMarkup(<IconPicker value="🍎" onChange={() => {}} disabled />);
    expect(icon).toMatch(/<button[^>]*disabled/);
    expect(icon).toContain("focus-visible:ring-2");
  });
});

describe("EmptyState variants", () => {
  it("stays backward compatible with no variant", () => {
    const html = renderToStaticMarkup(<EmptyState title="No chores due today" description="Nothing yet" />);
    expect(html).toContain("No chores due today");
    expect(html).toContain('data-variant="default"');
    expect(html).not.toContain("<svg");
  });

  it("gives each variant an icon, and unavailable is a status", () => {
    for (const v of ["first-use", "filtered", "all-done", "unavailable", "no-permission"] as const) {
      expect(renderToStaticMarkup(<EmptyState variant={v} title="t" />)).toContain("<svg");
    }
    expect(renderToStaticMarkup(<EmptyState variant="unavailable" title="t" />)).toContain('role="status"');
    expect(renderToStaticMarkup(<EmptyState variant="filtered" title="t" />)).not.toContain("role=");
  });

  it("uses the accent only for all-done", () => {
    expect(renderToStaticMarkup(<EmptyState variant="all-done" title="t" />)).toContain("text-primary-text");
    expect(renderToStaticMarkup(<EmptyState variant="filtered" title="t" />)).not.toContain("text-primary-text");
  });
});
