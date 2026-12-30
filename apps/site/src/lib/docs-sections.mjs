/** The docs sidebar, in order. The build fails if a docs page is missing here. Used by the sidebar and llms.txt. */
export const DOCS_SECTIONS = [
  { label: "Getting started", pages: ["getting-started/introduction", "getting-started/quick-start"] },
  {
    label: "Using Home CMS",
    pages: [
      "features/calendar",
      "features/meal-planner",
      "features/recipe-library",
      "features/ai-generation",
      "features/ai-assistants",
      "features/shopping-list",
      "features/chores-and-rewards",
      "features/polls",
      "features/photos",
      "features/family",
      "features/kitchen-screen",
      "features/kids-mode",
      "features/install-app",
      "mobile-app/connecting",
      "features/profile-and-login",
      "features/settings",
      "features/custom-code",
    ],
  },
  {
    label: "Self-hosting",
    pages: [
      "self-hosting/docker-compose",
      "self-hosting/truenas-scale",
      "self-hosting/synology",
      "self-hosting/unraid",
      "self-hosting/manual",
      "self-hosting/backups",
      "self-hosting/observability",
    ],
  },
  { label: "REST API", pages: ["api/overview", "api/endpoints"] },
  { label: "Contributing", pages: ["contributing/getting-started", "contributing/cross-platform", "contributing/roadmap"] },
];

const HISTORY = "https://github.com/kyletaylored/home-cms/blob/main/docs/history";

/** Old addresses of pages that were merged or moved, so that links to them still work. Never remove one. */
export const REDIRECTS = {
  "/getting-started/requirements/": "/getting-started/quick-start/#before-you-start",
  "/features/calendar-sync/": "/features/calendar/#publish-dinners-to-google-calendar",
  "/mobile-app/ios/": "/mobile-app/connecting/",
  "/mobile-app/android/": "/mobile-app/connecting/",
  "/api/authentication/": "/api/overview/#sign-in",
  "/api/family-members/": "/api/endpoints/#family-members",
  "/api/meal-plans/": "/api/endpoints/#meal-plans",
  "/api/recipes/": "/api/endpoints/#recipes",
  "/api/settings/": "/api/endpoints/#settings",
  "/api/shopping-list/": "/api/endpoints/#shopping-list",
  "/reference/chores-and-rbac-spec/": "/features/chores-and-rewards/",
  "/reference/data-model/": "https://github.com/kyletaylored/home-cms/blob/main/apps/server/src/lib/db/DATA_MODEL.md",
  "/reference/cms-framework-evaluation/": `${HISTORY}/cms-framework-evaluation.md`,
  "/reference/prd/": `${HISTORY}/prd.md`,
};
