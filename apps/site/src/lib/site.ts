export const SITE_NAME = "Home CMS";
export const SITE_DESCRIPTION =
  "A free, open-source family hub you run at home: shared calendar, meal planner, shopping list, chores, rewards and a kitchen screen, with no subscription.";
export const REPO_URL = "https://github.com/kyletaylored/home-cms";

/** A path on this site ("getting-started/introduction/") with the base the site is served under. */
export const href = (path = "") => `${import.meta.env.BASE_URL.replace(/\/$/, "")}/${path}`;

/** Links in the header of every page, marketing and docs. */
export const NAV_LINKS = [
  { label: "Features", path: "#features" },
  { label: "Self-hosting", path: "#self-hosting" },
  { label: "Tour", path: "demo/" },
  { label: "Docs", path: "getting-started/introduction/" },
] as const;
