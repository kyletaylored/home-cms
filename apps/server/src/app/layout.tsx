import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import { THEME } from "@home-cms/shared";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { RumInit } from "@/components/rum-init";
import { getSetting } from "@/lib/db/settings";
import { SETTING_KEYS } from "@/lib/db/schema";

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
});

export const metadata: Metadata = {
  // The manifest and icons are linked by Next from manifest.ts, icon.svg and apple-icon.png in this folder.
  title: "Home CMS",
  description: "Self-hosted family hub for meal planning, calendar, chores, and rewards",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Home CMS",
  },
};

export const viewport: Viewport = {
  themeColor: THEME.light.background,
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
