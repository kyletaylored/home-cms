"use client";

import { useEffect } from "react";
import { RADIUS, SPACING, THEME, TOUCH_TARGET, TYPE_SCALE } from "@home-cms/shared";

const font = ([size, line]: readonly [number, number], weight = 400) => `font: ${weight} ${size}px/${line}px system-ui, sans-serif;`;
const colors = (mode: "light" | "dark") => {
  const c = THEME[mode];
  return `--background: ${c.background}; --foreground: ${c.foreground}; --muted: ${c.mutedForeground}; --card: ${c.card}; --input: ${c.input}; --ring: ${c.primary};`;
};

// The design tokens as plain CSS, because globals.css may be part of what failed. Follows the device's light or
// dark setting: the app's own choice is applied by the layout this page replaces.
const CSS = `
:root { color-scheme: light dark; ${colors("light")} }
@media (prefers-color-scheme: dark) { :root { ${colors("dark")} } }
body { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: ${SPACING[3]}px; min-height: 100vh; margin: 0; padding: ${SPACING[3]}px; box-sizing: border-box; text-align: center; background: var(--background); color: var(--foreground); }
h1 { margin: 0; ${font(TYPE_SCALE.pageTitle, 600)} }
p { max-width: 24rem; margin: 0; color: var(--muted); ${font(TYPE_SCALE.secondary)} }
small { color: var(--muted); ${font(TYPE_SCALE.meta)} }
button { min-height: ${TOUCH_TARGET.default}px; padding: 0 ${SPACING[3]}px; border: 1px solid var(--input); border-radius: ${RADIUS.control}px; background: var(--card); color: var(--foreground); cursor: pointer; ${font(TYPE_SCALE.secondary, 500)} }
button:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
`;

// Only fires when the root layout itself throws — every other error is
// caught by app/error.tsx instead. Needs its own <html>/<body> since this
// replaces the root layout entirely, so it can't use shared components or
// globals.css that might depend on the layout that just failed.
export default function GlobalError({ error }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <head>
        <style>{CSS}</style>
      </head>
      <body>
        <h1>Something went wrong</h1>
        <p>Home CMS hit an unexpected error while loading. Try reloading the page.</p>
        {error.digest && <small>Error code: {error.digest}</small>}
        {/* A full reload: reset() alone would render the same failed layout data again. */}
        <button type="button" onClick={() => window.location.reload()}>
          Reload the page
        </button>
      </body>
    </html>
  );
}
