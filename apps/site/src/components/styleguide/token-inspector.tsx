import { useEffect, useRef, useState, type RefObject } from "react";
import { X } from "lucide-react";
import { MEMBER_COLORS, MOTION, RADIUS, SPACING, THEME, TYPE_SCALE, type ThemeRole } from "@home-cms/shared";
import { Button } from "@/components/ui/button";

type Row = { label: string; value: string; token?: string };

// Several roles can share a colour, so each list starts with the role that is usual there.
const TEXT_ROLES: ThemeRole[] = ["foreground", "mutedForeground", "primaryText", "primaryForeground", "primaryStrongForeground", "destructive", "destructiveForeground", "primary"];
const FILL_ROLES: ThemeRole[] = ["card", "background", "primary", "primaryStrong", "primaryLight", "secondary", "destructive", "foreground"];
const EDGE_ROLES: ThemeRole[] = ["border", "input", "primary", "destructive"];
const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
// An alpha of 0, not a colour that happens to end in one: rgb(107, 64, 0) is solid.
const isClear = (colour: string) => colour === "transparent" || /^rgba\(.*,\s*0\)$|\/\s*0\)$/.test(colour);

/** What each role's colour is here, in the browser's own notation, so it compares with a computed style. */
function rolesAt(el: Element) {
  const probe = document.createElement("span");
  probe.hidden = true;
  (el.closest("[data-inspect]") ?? document.body).append(probe);
  const read = (colour: string) => {
    probe.style.color = colour;
    return getComputedStyle(probe).color;
  };
  const roles = Object.fromEntries((Object.keys(THEME.light) as ThemeRole[]).map((role) => [role, read(`var(--${kebab(role)})`)]));
  const members = MEMBER_COLORS.map(read);
  probe.remove();
  return { roles, members };
}

function luminance(colour: string): number | null {
  const parts = colour.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
  if (!parts) return null;
  const [r, g, b] = parts.slice(1).map((n) => {
    const c = Number(n) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function inspect(el: Element): Row[] {
  const style = getComputedStyle(el);
  const { roles, members } = rolesAt(el);
  const name = (colour: string, order: ThemeRole[]) =>
    order.find((role) => roles[role] === colour) ?? (members.includes(colour) ? "a member's colour" : undefined);

  // What the text really sits on: the nearest element that paints something.
  let behind: Element | null = el;
  while (behind && isClear(getComputedStyle(behind).backgroundColor)) behind = behind.parentElement;
  const fill = behind ? getComputedStyle(behind).backgroundColor : "";

  const size = parseFloat(style.fontSize);
  const type = Object.entries(TYPE_SCALE).find(([, [px]]) => px === size)?.[0];
  const rows: Row[] = [
    { label: "Text", value: style.color, token: name(style.color, TEXT_ROLES) },
    { label: behind === el ? "Fill" : "Behind it", value: fill, token: name(fill, FILL_ROLES) },
  ];
  const [a, b] = [luminance(style.color), luminance(fill)];
  if (a !== null && b !== null) {
    rows.push({ label: "Contrast", value: `${((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(1)}:1` });
  }
  rows.push({ label: "Type", value: `${size}px, weight ${style.fontWeight}`, token: type });
  if (parseFloat(style.borderTopWidth) > 0) {
    rows.push({ label: "Edge", value: `${style.borderTopWidth} ${style.borderTopColor}`, token: name(style.borderTopColor, EDGE_ROLES) });
  }
  const radius = parseFloat(style.borderTopLeftRadius);
  if (radius > 0) {
    rows.push({ label: "Corners", value: style.borderTopLeftRadius, token: Object.entries(RADIUS).find(([, px]) => px === radius)?.[0] });
  }
  for (const [label, value] of [["Padding", style.padding], ["Gap", style.gap]] as const) {
    const steps = value.split(" ").map(parseFloat).filter((n) => n > 0);
    if (steps.length === 0) continue;
    rows.push({ label, value, token: steps.every((n) => (SPACING as readonly number[]).includes(n)) ? "on the spacing scale" : undefined });
  }
  const box = el.getBoundingClientRect();
  rows.push({ label: "Size", value: `${Math.round(box.width)} × ${Math.round(box.height)}px` });
  return rows;
}

/** While it is on, a click inside `area` shows what an element is made of instead of working it. */
export function TokenInspector({
  area,
  mode,
  onClose,
}: {
  area: RefObject<HTMLDivElement | null>;
  /** The preview theme: the values are read again when it changes. */
  mode: string;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<{ name: string; rows: Row[] } | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  const outlined = useRef<HTMLElement | SVGElement | null>(null);

  useEffect(() => {
    const root = area.current;
    if (!root) return;
    const clear = () => {
      outlined.current?.style.removeProperty("outline");
      outlined.current = null;
    };
    const show = (el: Element) => {
      clear();
      setPicked({ name: el.tagName.toLowerCase(), rows: inspect(el) });
      outlined.current = el as HTMLElement | SVGElement;
      outlined.current.style.outline = "2px dashed var(--ring)";
    };
    const pick = (event: MouseEvent) => {
      const target = event.target as Element;
      if (target.closest("[data-inspect-skip]")) return;
      event.preventDefault();
      event.stopPropagation();
      // The pointer meets the layer, so what lies under it never hovers and shows its resting colours. A click made
      // with the keyboard goes straight to its element.
      const el =
        target === layer.current
          ? document.elementsFromPoint(event.clientX, event.clientY).find((under) => under !== target && root.contains(under))
          : target;
      if (el) show(el);
    };
    root.addEventListener("click", pick, true);
    return () => {
      root.removeEventListener("click", pick, true);
      clear();
    };
  }, [area]);

  useEffect(() => {
    // Colours fade to the other theme, so wait for that.
    const timer = setTimeout(() => {
      const el = outlined.current;
      if (el) setPicked({ name: el.tagName.toLowerCase(), rows: inspect(el) });
    }, MOTION.feedback * 2);
    return () => clearTimeout(timer);
  }, [mode]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <>
      <div ref={layer} className="absolute inset-0 z-10 cursor-crosshair" />
      <div
        data-inspect-skip
        role="region"
        aria-label="Token inspector"
        className="fixed inset-x-3 bottom-3 z-20 max-h-[50vh] overflow-y-auto rounded-lg border bg-card p-4 text-foreground shadow-lg sm:left-auto sm:w-96"
      >
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-semibold">Token inspector</p>
          <Button variant="ghost" size="icon" aria-label="Close the token inspector" onClick={onClose} className="-mr-2 -mt-2">
            <X aria-hidden />
          </Button>
        </div>
        <div role="status">
          {picked ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Element</dt>
              <dd className="font-mono text-xs leading-5">{picked.name}</dd>
              {picked.rows.map((row) => (
                <div key={row.label} className="contents">
                  <dt className="text-muted-foreground">{row.label}</dt>
                  <dd className="min-w-0">
                    {row.token && <span className="mr-2 font-medium">{row.token}</span>}
                    <span className="break-words font-mono text-xs text-muted-foreground">{row.value}</span>
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">Select anything on the page to see the tokens it uses. Links and buttons don&apos;t work while this is open.</p>
          )}
        </div>
      </div>
    </>
  );
}
