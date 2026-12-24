import { redirect } from "next/navigation";
import { isSetupComplete } from "@/lib/db/settings";

// Forced dynamic for the same reason as the root page.tsx: a Server
// Component with no cookies()/headers() call is otherwise eligible for
// static prerendering, which would bake in whichever isSetupComplete()
// result the build-time database happened to have (always false for a
// fresh Docker build) and serve that forever. This is also the one real
// guard against re-running the setup wizard against a live household —
// completeSetup() itself has its own defense-in-depth check, but bouncing
// here first means a returning admin never even sees the form.
export const dynamic = "force-dynamic";

export default async function SetupLayout({ children }: { children: React.ReactNode }) {
  if (await isSetupComplete()) {
    // "/" sends someone signed in to Home (setup has just signed them in) and anyone else to sign in.
    redirect("/");
  }
  return children;
}
