// Screenshots of a real screen at the three review widths. They are captured from the demo data by
// apps/server/e2e/design-screens.spec.ts (`pnpm --filter server e2e:screens`) into
// apps/site/src/assets/screens/<screen>-<width>.jpg, so a product pattern on this page always has the
// shipped screen beside its specimens rather than a second copy of it.

export const SCREEN_WIDTHS = [
  { width: 1280, height: 800, label: "Desktop, 1280" },
  { width: 768, height: 1024, label: "Tablet, 768" },
  { width: 375, height: 812, label: "Phone, 375" },
] as const;

/** The screens the capture spec records. Keep in step with SCREENS in e2e/design-screens.spec.ts. */
export type ScreenSlug =
  | "dashboard"
  | "recipes"
  | "recipe-detail"
  | "recipe-new"
  | "shopping"
  | "calendar"
  | "planner"
  | "chores"
  | "chores-manage"
  | "lists"
  | "kiosk"
  | "polls"
  | "photos"
  | "idle-screen"
  | "rewards"
  | "family"
  | "settings"
  | "setup"
  | "login"
  | "not-found";

const SCREEN_URLS = import.meta.glob<string>("../../assets/screens/*.jpg", { eager: true, query: "?url", import: "default" });

export function screenShotSrc(screen: ScreenSlug, width: number): string {
  return SCREEN_URLS[`../../assets/screens/${screen}-${width}.jpg`];
}

/** The real screen at 1280, 768 and 375, each linking to the full-size image. */
export function ScreenShots({ screen, title }: { screen: ScreenSlug; title: string }) {
  return (
    <figure className="min-w-0 space-y-2">
      {/* Column widths follow each capture's width-to-height ratio, so the three whole screens line up at one
          height and nothing is cropped. */}
      <div className="grid grid-cols-[minmax(0,160fr)_minmax(0,75fr)_minmax(0,46fr)] items-start gap-3">
        {SCREEN_WIDTHS.map(({ width, height, label }) => (
          <a
            key={width}
            href={screenShotSrc(screen, width)}
            className="block overflow-hidden rounded-md border bg-secondary transition-opacity hover:opacity-90"
          >
            <img
              src={screenShotSrc(screen, width)}
              alt={`${title} at ${width}px`}
              width={width}
              height={height}
              loading="lazy"
              className="block h-auto w-full"
            />
            <span className="sr-only">{label}</span>
          </a>
        ))}
      </div>
      <figcaption className="text-sm text-muted-foreground">
        {title}, from the demo data at 1280, 768 and 375 px. Select one for the full screen.
      </figcaption>
    </figure>
  );
}
