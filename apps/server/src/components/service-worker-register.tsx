"use client";

import { useEffect } from "react";

// Registers the minimal pass-through service worker for PWA installability.
// Runs only in production builds inside a secure context so dev HMR and
// plain-HTTP LAN browsing never hit registration noise.
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    if (!window.isSecureContext) return;

    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Non-fatal: installability simply remains unavailable in restricted contexts.
    });
  }, []);

  return null;
}
