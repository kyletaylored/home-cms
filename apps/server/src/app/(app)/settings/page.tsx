import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { settings as settingsTable, SETTING_KEYS, familyMembers, uiPreferences } from "@/lib/db/schema";
import { getGoogleOAuthSource } from "@/lib/auth/google-oauth-settings";
import { isSmtpConfigured } from "@/lib/email/smtp-settings";
import { SettingsForm } from "./settings-form";

const NEVER_SEND_TO_CLIENT: string[] = [
  SETTING_KEYS.KIDS_MODE_PIN_HASH,
  SETTING_KEYS.GEMINI_API_KEY_ENC,
  SETTING_KEYS.GEMINI_API_KEY_IV,
  SETTING_KEYS.OPENAI_API_KEY_ENC,
  SETTING_KEYS.OPENAI_API_KEY_IV,
  SETTING_KEYS.ANTHROPIC_API_KEY_ENC,
  SETTING_KEYS.ANTHROPIC_API_KEY_IV,
  SETTING_KEYS.PEXELS_API_KEY_ENC,
  SETTING_KEYS.PEXELS_API_KEY_IV,
  SETTING_KEYS.GOOGLE_OAUTH_CLIENT_ID_ENC,
  SETTING_KEYS.GOOGLE_OAUTH_CLIENT_ID_IV,
  SETTING_KEYS.GOOGLE_OAUTH_CLIENT_SECRET_ENC,
  SETTING_KEYS.GOOGLE_OAUTH_CLIENT_SECRET_IV,
  SETTING_KEYS.SMTP_PASSWORD_ENC,
  SETTING_KEYS.SMTP_PASSWORD_IV,
];

export default async function SettingsPage() {
  const user = await requireUser();
  if (!hasRole(user, "admin")) redirect("/planner");

  const allSettings = await db.select().from(settingsTable);

  const settingsMap: Record<string, string> = {};
  for (const row of allSettings) {
    if (!NEVER_SEND_TO_CLIENT.includes(row.key)) {
      settingsMap[row.key] = row.value ?? "";
    }
  }

  // Never send the encrypted key values themselves (see NEVER_SEND_TO_CLIENT
  // above) — just whether a key has been saved at all, so the form can show
  // a "Configured" indicator without exposing anything sensitive.
  const configuredKeys = new Set(allSettings.filter((row) => row.value).map((row) => row.key));
  const aiKeysConfigured = {
    gemini: configuredKeys.has(SETTING_KEYS.GEMINI_API_KEY_ENC),
    openai: configuredKeys.has(SETTING_KEYS.OPENAI_API_KEY_ENC),
    anthropic: configuredKeys.has(SETTING_KEYS.ANTHROPIC_API_KEY_ENC),
  };

  const member = await db.query.familyMembers.findFirst({ where: eq(familyMembers.userId, user.id) });
  const navPref = member
    ? await db.query.uiPreferences.findFirst({ where: eq(uiPreferences.memberId, member.id) })
    : null;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>

      <SettingsForm
        initial={settingsMap}
        googleOAuthSource={await getGoogleOAuthSource()}
        smtpConfigured={await isSmtpConfigured()}
        aiKeysConfigured={aiKeysConfigured}
        initialNavOrientation={
          navPref?.navOrientation === "horizontal" || navPref?.navOrientation === "vertical"
            ? navPref.navOrientation
            : "auto"
        }
        otelStatus={{
          enabled: process.env.OTEL_ENABLED === "1",
          endpoint: process.env.OTEL_EXPORTER_OTLP_ENDPOINT ?? null,
        }}
      />

      <p className="text-sm text-muted-foreground">
        <Link href="/styleguide" className="font-medium text-primary-text underline-offset-4 hover:underline">
          Design system
        </Link>
        {" "}Colours, type and components, with live examples.
      </p>
    </div>
  );
}
