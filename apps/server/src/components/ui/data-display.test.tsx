import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Alert } from "./alert";
import { AvatarGroup } from "./avatar-group";
import { ListItem } from "./list-item";
import { Pagination, getPageItems, pageCount } from "./pagination";
import { Progress } from "./progress";
import { Skeleton } from "./skeleton";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "./table";

describe("pagination helpers", () => {
  it("computes pages from the API's total and limit", () => {
    expect(pageCount(0, 24)).toBe(1);
    expect(pageCount(48, 24)).toBe(2);
    expect(pageCount(49, 24)).toBe(3);
  });

  it("lists every page when there are few", () => {
    expect(getPageItems(2, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it("adds ellipses around the current page", () => {
    expect(getPageItems(1, 20)).toEqual([1, 2, 3, 4, 5, "ellipsis-end", 20]);
    expect(getPageItems(10, 20)).toEqual([1, "ellipsis-start", 9, 10, 11, "ellipsis-end", 20]);
    expect(getPageItems(20, 20)).toEqual([1, "ellipsis-start", 16, 17, 18, 19, 20]);
  });
});

describe("Pagination", () => {
  const html = renderToStaticMarkup(<Pagination page={1} pages={9} onPageChange={() => {}} />);

  it("is a labelled nav with aria-current on the current page", () => {
    expect(html).toContain('aria-label="Pagination"');
    expect(html).toMatch(/aria-label="Page 1"[^>]*aria-current="page"|aria-current="page"[^>]*aria-label="Page 1"/);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it("disables previous on the first page and has a phone summary", () => {
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Previous page"|<button[^>]*aria-label="Previous page"[^>]*disabled=""/);
    expect(html).toContain("Page 1 of 9");
  });
});

describe("AvatarGroup", () => {
  const members = ["Maple", "Sam", "Juno", "Ivy", "Theo", "Nora"].map((name) => ({ name }));
  const html = renderToStaticMarkup(<AvatarGroup members={members} max={4} />);

  it("names everyone in the group", () => {
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Maple, Sam, Juno, Ivy, Theo and Nora"');
  });

  it("shows an overflow count in the last slot", () => {
    expect(html).toContain("+3");
  });

  it("has no overflow when everyone fits", () => {
    expect(renderToStaticMarkup(<AvatarGroup members={members.slice(0, 3)} />)).not.toContain("+");
  });
});

describe("ListItem", () => {
  it("is static by default", () => {
    const html = renderToStaticMarkup(<ListItem title="Water plants" description="Maple" />);
    expect(html).toMatch(/^<div/);
    expect(html).not.toContain("hover:");
  });

  it("is a link or a button when interactive", () => {
    expect(renderToStaticMarkup(<ListItem title="A" href="/x" />)).toMatch(/^<a [^>]*href="\/x"/);
    expect(renderToStaticMarkup(<ListItem title="A" onClick={() => {}} />)).toMatch(/^<button type="button"/);
  });
});

describe("Table", () => {
  const html = renderToStaticMarkup(
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Chore</TableHead>
          <TableHead numeric>Points</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>Dishes</TableCell>
          <TableCell numeric>5</TableCell>
        </TableRow>
        <TableEmpty colSpan={2}>Nothing here</TableEmpty>
      </TableBody>
    </Table>,
  );

  it("scopes headers and right-aligns numbers", () => {
    expect(html).toContain('scope="col"');
    expect(html).toContain("text-right tabular-nums");
  });

  it("spans the empty row across the columns", () => {
    expect(html).toMatch(/<td colSpan="2"|<td colspan="2"/);
  });
});

describe("Alert", () => {
  it("announces errors assertively and others politely", () => {
    expect(renderToStaticMarkup(<Alert variant="error">Bad</Alert>)).toContain('role="alert"');
    expect(renderToStaticMarkup(<Alert variant="warning">Careful</Alert>)).toContain('role="status"');
  });

  it("always has an icon and the words", () => {
    const html = renderToStaticMarkup(<Alert variant="success" title="Saved">Done</Alert>);
    expect(html).toContain("<svg");
    expect(html).toContain("Saved");
  });

  it("only shows a dismiss button when asked", () => {
    expect(renderToStaticMarkup(<Alert>Hi</Alert>)).not.toContain('aria-label="Dismiss"');
    expect(renderToStaticMarkup(<Alert dismissible>Hi</Alert>)).toContain('aria-label="Dismiss"');
  });
});

describe("Progress", () => {
  const html = renderToStaticMarkup(<Progress label="Chores" valueText="3 of 5" value={60} />);

  it("exposes the value to assistive tech and as text", () => {
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="60"');
    expect(html).toContain("3 of 5");
  });

  it("clamps out-of-range values", () => {
    expect(renderToStaticMarkup(<Progress value={250} aria-label="x" />)).toContain('aria-valuenow="100"');
  });
});

describe("Skeleton", () => {
  it("only pulses when motion is allowed and is hidden from assistive tech", () => {
    const html = renderToStaticMarkup(<Skeleton className="h-4" />);
    expect(html).toContain("motion-safe:animate-pulse");
    expect(html).toContain('aria-hidden="true"');
  });
});
