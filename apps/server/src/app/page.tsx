import { redirect } from "next/navigation";
import { isSetupComplete } from "@/lib/db/settings";
import { getCurrentUserOrDevice } from "@/lib/auth/session";

// This page has no cookies()/headers() call, so Next's default static
// optimization is otherwise happy to prerender it once at build time and
// serve that output forever — including whatever isSetupComplete()/
// getCurrentUserOrDevice() happened to return against the build's database, which
// for a Docker build is a fresh, empty, schema-only DB (see docker/Dockerfile).
// That baked a permanent "redirect to /setup" into this route once, even
// though the real runtime database already had a completed setup — every
// visit then re-ran the setup wizard against live data. Forcing dynamic
// makes Next actually execute this on every request instead.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const setupComplete = await isSetupComplete();
  if (!setupComplete) {
    redirect("/setup");
  }
  // Session cookies are silently refreshed by proxy.ts before this
  // renders, so a still-logged-in visit lands straight on the dashboard
  // instead of bouncing to /login every time "/" is opened.
  if (await getCurrentUserOrDevice()) {
    redirect("/dashboard");
  }
  redirect("/login");
}
