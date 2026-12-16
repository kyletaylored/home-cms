import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Combobox } from "./combobox";
import { FilterChip, FilterChipGroup } from "./filter-chip";
import { ImageUpload, validateImageFile } from "./image-upload";
import { SearchInput } from "./search-input";

describe("SearchInput", () => {
  it("has an accessible name and no clear button while empty", () => {
    const html = renderToStaticMarkup(<SearchInput aria-label="Search recipes" value="" onValueChange={() => {}} />);
    expect(html).toContain('aria-label="Search recipes"');
    expect(html).not.toContain("Clear search");
  });

  it("shows a labelled clear button when it has text", () => {
    const html = renderToStaticMarkup(<SearchInput aria-label="Search recipes" value="soup" onValueChange={() => {}} />);
    expect(html).toMatch(/<button[^>]*aria-label="Clear search"/);
  });
});

describe("Combobox", () => {
  const options = [{ value: "a", label: "Apples" }];

  it("renders a closed combobox trigger showing the placeholder", () => {
    const html = renderToStaticMarkup(<Combobox options={options} value={null} onValueChange={() => {}} placeholder="Pick one" aria-invalid />);
    expect(html).toMatch(/<button[^>]*role="combobox"/);
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain("Pick one");
  });

  it("shows the selected label", () => {
    const html = renderToStaticMarkup(<Combobox options={options} value="a" onValueChange={() => {}} />);
    expect(html).toContain("Apples");
  });
});

describe("FilterChip", () => {
  it("exposes pressed state with aria-pressed", () => {
    const on = renderToStaticMarkup(<FilterChip pressed onPressedChange={() => {}}>Quick</FilterChip>);
    const off = renderToStaticMarkup(<FilterChip pressed={false} onPressedChange={() => {}}>Quick</FilterChip>);
    expect(on).toContain('aria-pressed="true"');
    expect(off).toContain('aria-pressed="false"');
  });

  it("draws a member dot only for member chips", () => {
    const member = renderToStaticMarkup(<FilterChip memberColor="#4c78a6" pressed={false} onPressedChange={() => {}}>Ana</FilterChip>);
    const tag = renderToStaticMarkup(<FilterChip pressed={false} onPressedChange={() => {}}>Quick</FilterChip>);
    expect(member).toContain("background-color");
    expect(tag).not.toContain("background-color");
  });

  it("offers Clear filters only while something is on", () => {
    const some = renderToStaticMarkup(<FilterChipGroup label="By tag" activeCount={1} onClear={() => {}}>x</FilterChipGroup>);
    const none = renderToStaticMarkup(<FilterChipGroup label="By tag" activeCount={0} onClear={() => {}}>x</FilterChipGroup>);
    expect(some).toContain("Clear filters");
    expect(some).toContain('role="group"');
    expect(none).not.toContain("Clear filters");
  });
});

describe("ImageUpload", () => {
  it("rejects wrong types and oversize files with a fix-it message", () => {
    expect(validateImageFile({ type: "application/pdf", size: 10 })).toMatch(/JPEG, PNG or WebP/);
    expect(validateImageFile({ type: "image/png", size: 6 * 1024 * 1024 })).toMatch(/smaller/);
    expect(validateImageFile({ type: "image/webp", size: 1024 })).toBeNull();
  });

  it("empty state is a button; with an image it offers replace and remove", () => {
    const empty = renderToStaticMarkup(<ImageUpload value={null} onSelect={() => {}} onRemove={() => {}} />);
    expect(empty).toContain("Add photo");
    const filled = renderToStaticMarkup(<ImageUpload value="/x.png" alt="Soup" onSelect={() => {}} onRemove={() => {}} />);
    expect(filled).toContain("Replace");
    expect(filled).toContain("Remove");
  });

  it("reports progress to assistive tech while uploading", () => {
    const html = renderToStaticMarkup(<ImageUpload value={null} status="uploading" progress={40} onSelect={() => {}} onRemove={() => {}} />);
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="40"');
  });

  it("announces a server error", () => {
    const html = renderToStaticMarkup(<ImageUpload value={null} status="error" error="Nope" onSelect={() => {}} onRemove={() => {}} />);
    expect(html).toMatch(/role="alert"[^>]*>Nope/);
  });
});
