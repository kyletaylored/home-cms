import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import { THEME } from "@home-cms/shared";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { RumInit } from "@/components/rum-init";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import { getSetting } from "@/lib/db/settings";
import { SETTING_KEYS } from "@/lib/db/schema";

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Home CMS",
  description: "Self-hosted family hub for meal planning, calendar, chores, and rewards",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Home CMS",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: THEME.light.primary,
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [rumEnabled, applicationId, clientToken, site] = await Promise.all([
    getSetting(SETTING_KEYS.RUM_ENABLED),
    getSetting(SETTING_KEYS.RUM_APPLICATION_ID),
    getSetting(SETTING_KEYS.RUM_CLIENT_TOKEN),
    getSetting(SETTING_KEYS.RUM_SITE),
  ]);

  return (
    <html lang="en" className={dmSans.variable}>
      <body>
        {children}
        <Toaster />
        <ServiceWorkerRegister />
        <RumInit
          enabled={rumEnabled === "1"}
          applicationId={applicationId ?? ""}
          clientToken={clientToken ?? ""}
          site={site || "datadoghq.com"}
        />
      </body>
    </html>
  );
}
