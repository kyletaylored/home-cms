import type { MetadataRoute } from "next";
import { THEME } from "@home-cms/shared";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Home CMS",
    short_name: "Home CMS",
    description: "Self-hosted family hub for meal planning, calendar, chores, and rewards",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: THEME.light.background,
    theme_color: THEME.light.primary,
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
