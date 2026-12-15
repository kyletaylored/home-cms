import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/rbac";
import { PageHeader } from "@/components/page-header";
import { Code } from "./specimen";
import { PreviewShell } from "./preview-shell";
import { STYLEGUIDE_GROUPS, indexLabel } from "./sections-meta";
import {
  ColourSection,
  IconsSection,
  MemberColoursSection,
  MotionSection,
  RadiusSection,
  SpacingSection,
  TypographySection,
} from "./foundations";
import { BadgesSection, ButtonsSection, CardsSection, FormControlsSection } from "./components-sections";
import { ComponentIndexSection, DoDontSection, PatternsSection } from "./patterns-sections";

export const metadata = { title: "Design system" };

function Index({ className }: { className?: string }) {
  return (
    <nav aria-label="Design system sections" className={className}>
      {STYLEGUIDE_GROUPS.map((group) => (
        <div key={group.label} className="mb-4">
          <p className="mb-1 text-xs text-muted-foreground">{group.label}</p>
          <ul className="grid grid-cols-2 gap-x-3 md:grid-cols-1">
            {group.items.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className="block rounded-md py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground md:px-2 md:hover:bg-secondary"
                >
                  {indexLabel(item)}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export default async function StyleguidePage() {
  const user = await requireUser();
  if (!hasRole(user, "admin")) notFound();

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Design system"
        description={
          <>
            Live specimens of every token and shared component. The rules behind them are in <Code>DESIGN.md</Code>.
          </>
        }
      />
      <PreviewShell>
        <div className="md:grid md:grid-cols-[180px_minmax(0,1fr)] md:gap-8">
          <Index className="mb-8 md:sticky md:top-6 md:mb-0 md:self-start" />
          <div className="min-w-0 space-y-14">
            <ColourSection />
            <MemberColoursSection />
            <TypographySection />
            <SpacingSection />
            <RadiusSection />
            <MotionSection />
            <IconsSection />
            <ButtonsSection />
            <BadgesSection />
            <FormControlsSection />
            <CardsSection />
            <PatternsSection />
            <DoDontSection />
            <ComponentIndexSection />
          </div>
        </div>
      </PreviewShell>
    </div>
  );
}

