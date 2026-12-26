/** The docs sidebar, in order. The build fails if a docs page is missing here. Used by the sidebar and llms.txt. */
export const DOCS_SECTIONS = [
  {
    label: "Getting started",
    pages: ["getting-started/introduction", "getting-started/requirements", "getting-started/quick-start"],
  },
  {
    label: "Self-hosting",
    pages: [
      "self-hosting/docker-compose",
      "self-hosting/manual",
      "self-hosting/synology",
      "self-hosting/unraid",
      "self-hosting/truenas-scale",
      "self-hosting/observability",
    ],
  },
  { label: "Mobile app", pages: ["mobile-app/connecting", "mobile-app/ios", "mobile-app/android"] },
  {
    label: "Features",
    pages: [
      "features/ai-generation",
      "features/calendar-sync",
      "features/family",
      "features/kids-mode",
      "features/meal-planner",
      "features/profile-and-login",
      "features/recipe-library",
      "features/shopping-list",
    ],
  },
  {
    label: "API reference",
    pages: [
      "api/overview",
      "api/authentication",
      "api/family-members",
      "api/meal-plans",
      "api/recipes",
      "api/settings",
      "api/shopping-list",
    ],
  },
  { label: "Contributing", pages: ["contributing/getting-started", "contributing/cross-platform"] },
  {
    label: "Reference",
    pages: [
      "reference/chores-and-rbac-spec",
      "reference/cms-framework-evaluation",
      "reference/data-model",
      "reference/prd",
    ],
  },
];
