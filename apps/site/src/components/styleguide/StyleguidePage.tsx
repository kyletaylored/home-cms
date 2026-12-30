import { PageHeader } from "@/components/page-header";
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
import { SystemTokensSection } from "./tokens-sections";
import { StatesSection } from "./states-section";
import { FormsSection } from "./forms-section";
import { AccessibilitySection } from "./accessibility-section";
import { ResponsiveSection } from "./responsive-section";
import { DateAndTimeSection, FilterChipsSection, ImageUploadSection, SearchAndComboboxSection } from "./inputs-section";
import {
  AlertsSection,
  AvatarsSection,
  ListsAndTablesSection,
  LoadingAndProgressSection,
  PaginationSection,
} from "./data-display-section";
import { EmptyStatesSection } from "./empty-states-section";
import { DialogsSection, MenusSection, ToastsSection, TooltipsAndPopoversSection } from "./overlays-section";
import { AppShellSection, OfflineAndErrorsSection, OnboardingSection, SettingsScreenSection } from "./screens-shell-section";
import { RecipeCardSection, RecipeDetailSection, RecipeFormSection } from "./screens-recipes-section";
import { CalendarAndPlannerSection, SearchResultsSection, ShoppingListSection } from "./screens-planning-section";
import {
  ChoresSection,
  PollsSection,
  PhotosSection,
  ConfirmationFlowsSection,
  FamilyManagementSection,
  NotificationsSection,
  RewardsSection,
} from "./screens-household-section";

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
        <div className="md:grid md:grid-cols-[180px_minmax(0,1fr)] md:gap-8">
          <Index className="mb-8 md:sticky md:top-6 md:mb-0 md:max-h-[calc(100vh-3rem)] md:self-start md:overflow-y-auto md:pr-1" />
          <div className="min-w-0 space-y-14">
            <ColourSection />
            <MemberColoursSection />
            <TypographySection />
            <SpacingSection />
            <RadiusSection />
            <MotionSection />
            <IconsSection />
            <SystemTokensSection />
            <ButtonsSection />
            <BadgesSection />
            <FormControlsSection />
            <CardsSection />
            <StatesSection />
            <SearchAndComboboxSection />
            <DateAndTimeSection />
            <ImageUploadSection />
            <FilterChipsSection />
            <AvatarsSection />
            <ListsAndTablesSection />
            <PaginationSection />
            <LoadingAndProgressSection />
            <AlertsSection />
            <ToastsSection />
            <EmptyStatesSection />
            <DialogsSection />
            <MenusSection />
            <TooltipsAndPopoversSection />
            <FormsSection />
            <PatternsSection />
            <DoDontSection />
            <AppShellSection />
            <RecipeCardSection />
            <RecipeDetailSection />
            <RecipeFormSection />
            <ShoppingListSection />
            <CalendarAndPlannerSection />
            <ChoresSection />
            <PollsSection />
            <PhotosSection />
            <RewardsSection />
            <FamilyManagementSection />
            <SettingsScreenSection />
            <SearchResultsSection />
            <NotificationsSection />
            <ConfirmationFlowsSection />
            <OnboardingSection />
            <OfflineAndErrorsSection />
            <AccessibilitySection />
            <ResponsiveSection />
            <ComponentIndexSection />
          </div>
        </div>
      </PreviewShell>
    </div>
  );
}

