import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import { headers } from "next/headers";
import { THEME } from "@home-cms/shared";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { RumInit } from "@/components/rum-init";
import { getCurrentUserOrDevice } from "@/lib/auth/session";
import { getSetting } from "@/lib/db/settings";
import { SETTING_KEYS } from "@/lib/db/schema";
import { getCustomCode } from "@/lib/custom-code";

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
  const [rumEnabled, applicationId, clientToken, site, customCode] = await Promise.all([
    getSetting(SETTING_KEYS.RUM_ENABLED),
    getSetting(SETTING_KEYS.RUM_APPLICATION_ID),
    getSetting(SETTING_KEYS.RUM_CLIENT_TOKEN),
    getSetting(SETTING_KEYS.RUM_SITE),
    headers().then((h) => getCustomCode(h, async () => (await getCurrentUserOrDevice()) !== null)),
  ]);

  return (
    <html lang="en" className={dmSans.variable}>
      <body>
        {/* Before the rest of the page, so it works like code in <head>. It isn't put in <head> itself because React would
            then own everything in there, and drop the app's own styles if it ever had to draw the page again. As part of
            the page's HTML its scripts run on every full load, but not when React adds it later. */}
        {customCode !== null && (
          // Unfiltered on purpose: running what an admin pastes is the feature, and only admins can save it (#159).
          // no-dd-sa:datadog/typescript-xss
          <div hidden data-custom-code suppressHydrationWarning dangerouslySetInnerHTML={{ __html: customCode }} />
        )}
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
