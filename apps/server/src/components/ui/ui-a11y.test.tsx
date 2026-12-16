import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Button } from "./button";
import { Field } from "./field";
import { Input } from "./input";

// Server-rendered markup is enough to check the accessibility wiring the design system promises.
describe("Button loading", () => {
  const html = renderToStaticMarkup(<Button loading>Save recipe</Button>);

  it("keeps the label in the accessible name", () => {
    expect(html).toContain("Save recipe");
    expect(html).not.toMatch(/invisible|sr-only|display:\s*none|visibility:\s*hidden/);
  });

  it("is busy and aria-disabled but not disabled, so it keeps focus", () => {
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toMatch(/\sdisabled=""/);
  });

  it("is a plain button when not loading", () => {
    const idle = renderToStaticMarkup(<Button>Save recipe</Button>);
    expect(idle).not.toContain('aria-busy="');
    expect(idle).not.toContain('aria-disabled="');
  });
});

describe("Field", () => {
  const html = renderToStaticMarkup(
    <Field id="name" label="Name" required helper="Shown on the calendar" error="Add a name" value="Al" maxLength={40}>
      {(control) => <Input {...control} />}
    </Field>,
  );

  it("links the label to the control", () => {
    expect(html).toContain('for="name"');
    expect(html).toMatch(/<input[^>]*id="name"/);
  });

  it("describes the control with the error, helper and counter", () => {
    expect(html).toMatch(/<input[^>]*aria-describedby="name-error name-helper name-count"/);
    expect(html).toMatch(/<input[^>]*aria-invalid="true"/);
    expect(html).toMatch(/<input[^>]*aria-required="true"/);
    expect(html).toContain('id="name-error"');
    expect(html).toContain("2 / 40");
  });

  it("marks required with text, not colour alone", () => {
    expect(html).toContain(">Required<");
  });

  it("leaves aria-invalid off without an error", () => {
    const ok = renderToStaticMarkup(<Field id="n" label="Name">{(c) => <Input {...c} />}</Field>);
    expect(ok).not.toContain('aria-invalid="');
    expect(ok).not.toContain('aria-describedby="');
  });
});
