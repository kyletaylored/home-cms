import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/rbac";
import { getSetting } from "@/lib/db/settings";
import { householdTimeZone } from "@/lib/date-household";
import { db } from "@/lib/db/client";
import { settings as settingsTable, SETTING_KEYS, familyMembers, uiPreferences } from "@/lib/db/schema";
import { getGoogleOAuthSource } from "@/lib/auth/google-oauth-settings";
import { isSmtpConfigured } from "@/lib/email/smtp-settings";
import { getCalendarSyncSettings } from "@/lib/calendar/syncSettings";
import { listJobs } from "@/lib/jobs/runner";
import { listDevices } from "@/lib/auth/devices";
import { getBackupOverview } from "@/lib/backups/backup";
import { getUpdateStatus } from "@/lib/updates/update-check";
import { isCustomCodeDisabled } from "@/lib/custom-code";
import { DEFAULT_SERVICE_NAME, isOtelEnabled } from "@/lib/telemetry/config";
import { PageHeader } from "@/components/page-header";
import { SettingsForm } from "./settings-form";
import { CalendarSyncSection } from "./calendar-sync-section";
import { AssistantsSettings } from "./assistants-settings";
import { ScreensSection } from "./screens-section";
import { BackupsSection } from "./backups-section";
import { ScheduledJobsSection } from "./scheduled-jobs-section";
import { UpdatesSection } from "./updates-section";
import { PageBody } from "@/components/page-body";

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
  if (!hasRole(user, "family_manager")) redirect("/planner");
  // Family managers can connect assistants and set up kitchen screens, and that is all of Settings they get.
  if (!hasRole(user, "admin")) {
    const [screens, zone, format] = await Promise.all([listDevices(), householdTimeZone(), getSetting(SETTING_KEYS.TIME_FORMAT)]);
    return (
      <PageBody width="reading" className="space-y-8">
        <PageHeader title="Settings" description="Only an admin can change the other settings" />
        <ScreensSection initialDevices={screens} timeZone={zone} hour12={format !== "24h"} />
        <AssistantsSettings user={user} />
      </PageBody>
    );
  }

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
  const devices = await listDevices();
  const scheduledJobs = await listJobs();
  const calendarSync = await getCalendarSyncSettings();
  const googleOAuthSource = await getGoogleOAuthSource();
  const backupOverview = await getBackupOverview();
  const updateStatus = await getUpdateStatus();
  const hour12 = (settingsMap[SETTING_KEYS.TIME_FORMAT] || "12h") !== "24h";
  const timeZone = settingsMap[SETTING_KEYS.HOUSEHOLD_TIMEZONE] || "UTC";

  return (
    <PageBody width="reading" className="space-y-8">
      <PageHeader title="Settings" />

      <SettingsForm
        initial={settingsMap}
        googleOAuthSource={googleOAuthSource}
        smtpConfigured={await isSmtpConfigured()}
        aiKeysConfigured={aiKeysConfigured}
        initialNavOrientation={
          navPref?.navOrientation === "horizontal" || navPref?.navOrientation === "vertical"
            ? navPref.navOrientation
            : "auto"
        }
        otelStatus={{
          enabled: isOtelEnabled(),
          endpoint: process.env.OTEL_EXPORTER_OTLP_ENDPOINT || null,
          serviceName: process.env.OTEL_SERVICE_NAME || DEFAULT_SERVICE_NAME,
        }}
        screensSection={
          <ScreensSection initialDevices={devices} timeZone={timeZone} hour12={hour12} />
        }
        assistantsSection={<AssistantsSettings user={user} />}
        calendarSyncSection={
          <CalendarSyncSection
            oauthConfigured={googleOAuthSource !== "none"}
            connected={Boolean(user.googleRefreshToken)}
            timeZoneIsDefault={timeZone === "UTC"}
            initial={{
              enabled: calendarSync.enabled,
              calendarId: calendarSync.calendarId,
              ownerName: calendarSync.ownerName,
              isOwner: calendarSync.ownerId === user.id,
            }}
          />
        }
        customCodeDisabled={isCustomCodeDisabled()}
        backupsSection={<BackupsSection initialOverview={backupOverview} hour12={hour12} />}
        scheduledJobsSection={
          <ScheduledJobsSection
            initialJobs={scheduledJobs}
            hour12={hour12}
            ownsCalendarSync={calendarSync.ownerId === null || calendarSync.ownerId === user.id}
          />
        }
        updatesSection={
          <UpdatesSection
            initialStatus={updateStatus}
            timeZone={settingsMap[SETTING_KEYS.HOUSEHOLD_TIMEZONE] || "UTC"}
            hour12={hour12}
          />
        }
      />
    </PageBody>
  );
}
