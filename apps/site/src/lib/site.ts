export const SITE_NAME = "Home CMS";
export const REPO_URL = "https://github.com/kyletaylored/home-cms";

/** A path on this site ("getting-started/introduction/") with the base the site is served under. */
export const href = (path = "") => `${import.meta.env.BASE_URL.replace(/\/$/, "")}/${path}`;

/** Links in the header of every page, marketing and docs. */
export const NAV_LINKS = [
  { label: "Features", path: "#features" },
  { label: "Self-hosting", path: "#self-hosting" },
  { label: "Docs", path: "getting-started/introduction/" },
] as const;
