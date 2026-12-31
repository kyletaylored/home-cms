import { useEffect, useRef, useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SCREEN_WIDTHS } from "./screen-shots";

const NAMES = { 375: "Phone", 768: "Tablet", 1280: "Desktop" } as const;
type Theme = "light" | "dark";

/** One section in a page of its own, so its breakpoints, menus and dialogs act on the width shown. */
function Frame({ section, title, theme, width, height }: { section: string; title: string; theme: Theme; width: number; height: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(0);
  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => setAvailable(entry.contentRect.width));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  const scale = available ? Math.min(1, available / width) : 0;
  return (
    <div ref={box} className="min-w-0 overflow-hidden" style={{ height: height * scale }}>
      {scale > 0 && (
        <iframe
          title={`${title}, ${theme}, ${width}px wide`}
          src={`${import.meta.env.BASE_URL}design/preview/?section=${section}&theme=${theme}`}
          className="origin-top-left rounded-md border bg-background"
          style={{ width, height, transform: `scale(${scale})` }}
        />
      )}
    </div>
  );
}

/** A section at a real phone, tablet or desktop width, in light, dark or both side by side. */
export function SizePreview({ section, title }: { section: string; title: string }) {
  const [width, setWidth] = useState<number>(375);
  const [theme, setTheme] = useState<Theme | "both">("both");
  const { height } = SCREEN_WIDTHS.find((s) => s.width === width) ?? SCREEN_WIDTHS[0];
  const themes: Theme[] = theme === "both" ? ["light", "dark"] : [theme];
  return (
    <div className="space-y-3 rounded-lg bg-secondary p-3">
      <div className="flex flex-wrap gap-3">
        <Tabs value={String(width)} onValueChange={(value) => setWidth(Number(value))}>
          <TabsList aria-label="Preview width">
            {[...SCREEN_WIDTHS].reverse().map((s) => (
              <TabsTrigger key={s.width} value={String(s.width)}>
                {NAMES[s.width]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <Tabs value={theme} onValueChange={(value) => setTheme(value as Theme | "both")}>
          <TabsList aria-label="Preview theme">
            <TabsTrigger value="light">Light</TabsTrigger>
            <TabsTrigger value="dark">Dark</TabsTrigger>
            <TabsTrigger value="both">Both</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <div className={themes.length > 1 ? "grid grid-cols-2 gap-3" : undefined}>
        {themes.map((t) => (
          <Frame key={`${t}-${width}`} section={section} title={title} theme={t} width={width} height={height} />
        ))}
      </div>
    </div>
  );
}
