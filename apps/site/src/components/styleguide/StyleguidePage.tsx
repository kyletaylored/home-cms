import { PageHeader } from "@/components/page-header";
import { DesignNav } from "./design-nav";
import { PreviewShell } from "./preview-shell";
import { SECTIONS } from "./sections";
import { STYLEGUIDE_GROUPS } from "./sections-meta";

// The app's real components, rendered by the docs site (astro.config.mjs aliases "@/" to apps/server/src),
// so this page always shows what ships. Rules live in DESIGN.md.
export default function StyleguidePage() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Design system"
        description={
          <>
            Live specimens of every token and shared component in the Home CMS web app, rendered from the app's own code. The rules behind them are in{" "}
            <a className="text-primary-text underline underline-offset-4" href="https://github.com/kyletaylored/home-cms/blob/main/DESIGN.md">DESIGN.md</a>.
          </>
        }
      />
      <PreviewShell>
        <div className="md:grid md:grid-cols-[200px_minmax(0,1fr)] md:gap-8">
          <DesignNav className="mb-8 md:sticky md:top-6 md:mb-0 md:max-h-[calc(100vh-3rem)] md:self-start md:overflow-y-auto md:p-1" />
          <div className="min-w-0 space-y-14">
            {STYLEGUIDE_GROUPS.flatMap((group) =>
              group.items.map(({ id }) => {
                const SectionBody = SECTIONS[id];
                return <SectionBody key={id} />;
              }),
            )}
          </div>
        </div>
      </PreviewShell>
    </div>
  );
}
