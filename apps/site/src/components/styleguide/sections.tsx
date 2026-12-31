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
import { DoDontSection, PatternsSection } from "./patterns-sections";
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
import { ChangelogSection } from "./changelog-section";
import { ComponentIndexSection } from "./component-index";
import type { SectionId } from "./sections-meta";

/** What each section in sections-meta.ts shows. The order on the page is the order there. */
export const SECTIONS: Record<SectionId, React.ComponentType> = {
  colour: ColourSection,
  "member-colours": MemberColoursSection,
  typography: TypographySection,
  spacing: SpacingSection,
  radius: RadiusSection,
  motion: MotionSection,
  icons: IconsSection,
  "system-tokens": SystemTokensSection,
  buttons: ButtonsSection,
  "badges-and-tags": BadgesSection,
  "form-controls": FormControlsSection,
  cards: CardsSection,
  states: StatesSection,
  "search-and-combobox": SearchAndComboboxSection,
  "date-and-time": DateAndTimeSection,
  "image-upload": ImageUploadSection,
  "filter-chips": FilterChipsSection,
  avatars: AvatarsSection,
  "lists-and-tables": ListsAndTablesSection,
  pagination: PaginationSection,
  "loading-and-progress": LoadingAndProgressSection,
  alerts: AlertsSection,
  toasts: ToastsSection,
  "empty-states": EmptyStatesSection,
  dialogs: DialogsSection,
  menus: MenusSection,
  "tooltips-and-popovers": TooltipsAndPopoversSection,
  forms: FormsSection,
  patterns: PatternsSection,
  "do-and-dont": DoDontSection,
  "app-shell": AppShellSection,
  "recipe-card": RecipeCardSection,
  "recipe-detail": RecipeDetailSection,
  "recipe-form": RecipeFormSection,
  "shopping-list": ShoppingListSection,
  "calendar-and-planner": CalendarAndPlannerSection,
  chores: ChoresSection,
  polls: PollsSection,
  photos: PhotosSection,
  rewards: RewardsSection,
  "family-management": FamilyManagementSection,
  settings: SettingsScreenSection,
  "search-results": SearchResultsSection,
  notifications: NotificationsSection,
  "confirmation-flows": ConfirmationFlowsSection,
  onboarding: OnboardingSection,
  "offline-and-errors": OfflineAndErrorsSection,
  accessibility: AccessibilitySection,
  responsive: ResponsiveSection,
  "component-index": ComponentIndexSection,
  changelog: ChangelogSection,
};
