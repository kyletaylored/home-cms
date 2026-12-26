import type { MetadataRoute } from "next";
import { THEME } from "@home-cms/shared";

// Makes the web app installable. Browsers only offer that over HTTPS or on localhost. There is no service worker on
// purpose: browsers no longer ask for one, and the app would gain nothing from it without storing household data on the
// device. The icons come from `pnpm --filter site brand`.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Home CMS",
    short_name: "Home CMS",
    description: "Self-hosted family hub for meal planning, calendar, chores, and rewards",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: THEME.light.background,
    // The bar around an installed app matches the page behind it.
    theme_color: THEME.light.background,
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
