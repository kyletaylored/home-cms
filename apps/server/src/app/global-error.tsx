"use client";

import { useEffect } from "react";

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
      <body
        style={{
          display: "flex",
          minHeight: "100vh",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "1rem",
          textAlign: "center",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        
        <h1 style={{ fontSize: "1.125rem", fontWeight: 600 }}>Something went wrong</h1>
        <p style={{ maxWidth: "24rem", fontSize: "0.875rem", color: "#6b7280" }}>
          Home CMS hit an unexpected error while loading. Try reloading the page.
        </p>
        {error.digest && (
          <p style={{ margin: 0, fontSize: "0.75rem", color: "#6b7280" }}>Error code: {error.digest}</p>
        )}
        <button
          // A full reload: reset() alone would render the same failed layout data again.
          onClick={() => window.location.reload()}
          style={{
            borderRadius: "0.375rem",
            border: "1px solid #d1d5db",
            padding: "0.5rem 1rem",
            fontSize: "0.875rem",
            cursor: "pointer",
          }}
        >
          Reload the page
        </button>
      </body>
    </html>
  );
}
