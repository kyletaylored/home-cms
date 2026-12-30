"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDelete } from "@/components/confirm-delete";
import { SettingsSection } from "@/components/settings-section";
import { IdleScreenSection } from "./idle-screen-section";
import { SETTINGS_SECTIONS, SettingsSectionNav } from "./settings-section-nav";
import { AppearanceSection } from "./appearance-section";
import { CustomCodeSection } from "./custom-code-section";
import { ObservabilityStatusTable, type OtelStatus } from "./observability-status-table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";

type ResetMode = "data-only" | "full" | null;

const RESET_COPY: Record<Exclude<ResetMode, null>, { title: string; description: string }> = {
  "data-only": {
    title: "Reset household data",
    description:
      "Deletes recipes, ingredients, meal plans, chores, rewards and balances, lists, tasks, calendar events, notifications, family members and photos. Keeps logins, kitchen screens, integrations and settings. Turns Google Calendar sync off; nothing is deleted in Google.",
  },
  full: {
    title: "Full factory reset",
    description:
      "Deletes everything the household has added, plus all logins, kitchen screens and settings, and returns the app to first-run setup. Nothing is deleted in Google.",
  },
};

type GoogleOAuthSource = "database" | "env" | "none";

type AiProvider = "gemini" | "openai" | "anthropic";

const AI_PROVIDER_META: Record<AiProvider, { label: string; endpoint: string }> = {
  gemini: { label: "Gemini", endpoint: "gemini-key" },
  openai: { label: "OpenAI", endpoint: "openai-key" },
  anthropic: { label: "Anthropic", endpoint: "anthropic-key" },
};

const NO_TIMEZONES: string[] = [];
let cachedTimezones: string[] | null = null;
const noSubscribe = () => () => {};
function browserTimezones(): string[] {
  // supportedValuesOf is missing on older kiosk browsers (Safari < 15.4); the list is only suggestions.
  cachedTimezones ??= typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : NO_TIMEZONES;
  return cachedTimezones;
}
// Same test as the server: aliases like US/Central are valid even though supportedValuesOf doesn't list them.
function isValidTimeZone(value: string): boolean {
  if (!value) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
function browserTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function SettingsForm({
  initial,
  googleOAuthSource,
  smtpConfigured,
  aiKeysConfigured,
  initialNavOrientation,
  otelStatus,
  screensSection,
  assistantsSection,
  calendarSyncSection,
  customCodeDisabled = false,
  backupsSection,
  scheduledJobsSection,
  updatesSection,
}: {
  initial: Record<string, string>;
  googleOAuthSource: GoogleOAuthSource;
  smtpConfigured: boolean;
  aiKeysConfigured: Record<AiProvider, boolean>;
  initialNavOrientation: "auto" | "vertical" | "horizontal";
  otelStatus: OtelStatus;
  screensSection?: React.ReactNode;
  assistantsSection?: React.ReactNode;
  calendarSyncSection?: React.ReactNode;
  /** The server ignores custom code (DISABLE_CUSTOM_CODE). */
  customCodeDisabled?: boolean;
  backupsSection?: React.ReactNode;
  scheduledJobsSection?: React.ReactNode;
  updatesSection?: React.ReactNode;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [householdName, setHouseholdName] = useState(initial.household_name ?? "");
  const [householdLocation, setHouseholdLocation] = useState(initial.household_location ?? "");
  const [householdTimezone, setHouseholdTimezone] = useState(initial.household_timezone || "UTC");
  // Empty on the server and during hydration: the browser's zone list and its own zone can differ from the
  // server's, so rendering them in SSR would cause a hydration mismatch.
  const timezones = useSyncExternalStore(noSubscribe, browserTimezones, () => NO_TIMEZONES);
  const deviceTimezone = useSyncExternalStore(noSubscribe, browserTimezone, () => "");
  const timezoneInvalid = !isValidTimeZone(householdTimezone);
  const [weekdayMax, setWeekdayMax] = useState(initial.complexity_weekday_max ?? "2");
  const [weekendMax, setWeekendMax] = useState(initial.complexity_weekend_max ?? "4");
  const [unitTemperature, setUnitTemperature] = useState(initial.unit_temperature || "fahrenheit");
  const [unitCurrency, setUnitCurrency] = useState(initial.unit_currency || "USD");
  const [timeFormat, setTimeFormat] = useState(initial.time_format || "12h");
  const [savingUnits, setSavingUnits] = useState(false);
  const [aiKeyInputs, setAiKeyInputs] = useState<Record<AiProvider, string>>({
    gemini: "",
    openai: "",
    anthropic: "",
  });
  const [aiKeySaving, setAiKeySaving] = useState<Record<AiProvider, boolean>>({
    gemini: false,
    openai: false,
    anthropic: false,
  });
  const [aiKeyConfigured, setAiKeyConfigured] = useState(aiKeysConfigured);
  const [activeProvider, setActiveProvider] = useState(initial.ai_active_provider || "gemini");
  const [savingProvider, setSavingProvider] = useState(false);
  const [navOrientation, setNavOrientation] = useState(initialNavOrientation);
  const [savingNavOrientation, setSavingNavOrientation] = useState(false);
  const [pexelsKey, setPexelsKey] = useState("");
  const [googleClientId, setGoogleClientId] = useState("");
  const [googleClientSecret, setGoogleClientSecret] = useState("");
  const [oauthSource, setOauthSource] = useState<GoogleOAuthSource>(googleOAuthSource);
  const [savingOAuth, setSavingOAuth] = useState(false);
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPassword, setSmtpPassword] = useState("");
  const [smtpFrom, setSmtpFrom] = useState("");
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [isSmtpConfigured, setIsSmtpConfigured] = useState(smtpConfigured);
  const [savingSmtp, setSavingSmtp] = useState(false);
  const [testingSmtp, setTestingSmtp] = useState(false);
  const [rumEnabled, setRumEnabled] = useState(initial.rum_enabled === "1");
  const [rumApplicationId, setRumApplicationId] = useState(initial.rum_application_id ?? "");
  const [rumClientToken, setRumClientToken] = useState(initial.rum_client_token ?? "");
  const [rumSite, setRumSite] = useState(initial.rum_site || "datadoghq.com");
  const [savingRum, setSavingRum] = useState(false);
  const [kidsPin, setKidsPin] = useState("");
  const [saving, setSaving] = useState(false);
  const [resetMode, setResetMode] = useState<ResetMode>(null);
  const [resetConfirm, setResetConfirm] = useState("");
  const [resetting, setResetting] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        household_name: householdName,
        household_location: householdLocation,
        household_timezone: householdTimezone,
        complexity_weekday_max: weekdayMax,
        complexity_weekend_max: weekendMax,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      toast({ title: "Failed to save settings", variant: "destructive" });
      return;
    }
    toast({ title: "Settings saved" });
  }

  // Shared by all three providers — each key endpoint validates the key
  // against the real provider API before storing it (see e.g.
  // validateGeminiKey in lib/ai/gemini.ts), returning `valid: false` rather
  // than a 400 when the key itself doesn't work, so an invalid key is never
  // silently accepted.
  async function handleSaveAiKey(provider: AiProvider) {
    const apiKey = aiKeyInputs[provider].trim();
    if (!apiKey) return;
    setAiKeySaving((prev) => ({ ...prev, [provider]: true }));
    const res = await fetch(`/api/settings/${AI_PROVIDER_META[provider].endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ apiKey }),
    });
    const json = await res.json().catch(() => null);
    setAiKeySaving((prev) => ({ ...prev, [provider]: false }));
    if (!res.ok || !json?.data?.valid) {
      toast({
        title: `That ${AI_PROVIDER_META[provider].label} API key didn't validate`,
        description: "Double check it's correct and active, then try again.",
        variant: "destructive",
      });
      return;
    }
    setAiKeyInputs((prev) => ({ ...prev, [provider]: "" }));
    setAiKeyConfigured((prev) => ({ ...prev, [provider]: true }));
    toast({ title: `${AI_PROVIDER_META[provider].label} API key saved` });
  }

  async function handleClearAiKey(provider: AiProvider) {
    setAiKeySaving((prev) => ({ ...prev, [provider]: true }));
    const res = await fetch(`/api/settings/${AI_PROVIDER_META[provider].endpoint}`, { method: "DELETE" });
    setAiKeySaving((prev) => ({ ...prev, [provider]: false }));
    if (!res.ok) {
      toast({ title: `Failed to clear the ${AI_PROVIDER_META[provider].label} key`, variant: "destructive" });
      return;
    }
    setAiKeyConfigured((prev) => ({ ...prev, [provider]: false }));
    toast({ title: `${AI_PROVIDER_META[provider].label} API key cleared` });
  }

  async function handleSaveActiveProvider(provider: string) {
    setActiveProvider(provider);
    setSavingProvider(true);
    const res = await fetch("/api/settings/active-provider", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider }),
    });
    setSavingProvider(false);
    if (!res.ok) {
      toast({ title: "Failed to switch AI provider", variant: "destructive" });
      return;
    }
    toast({ title: "Active AI provider updated" });
  }

  async function handleChangeNavOrientation(next: string) {
    setNavOrientation(next as typeof navOrientation);
    setSavingNavOrientation(true);
    const res = await fetch("/api/settings/nav-orientation", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ navOrientation: next }),
    });
    setSavingNavOrientation(false);
    if (!res.ok) {
      toast({ title: "Failed to update layout", variant: "destructive" });
      return;
    }
    router.refresh();
  }

  // Auto-saves on change via the generic PATCH /api/settings endpoint
  // (same one the household name/location form submits to) rather than a
  // dedicated route — these are plain, non-sensitive settings.
  async function handleChangeUnit(key: "unit_temperature" | "unit_currency" | "time_format", value: string) {
    if (key === "unit_temperature") setUnitTemperature(value);
    if (key === "unit_currency") setUnitCurrency(value);
    if (key === "time_format") setTimeFormat(value);
    setSavingUnits(true);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [key]: value }),
    });
    setSavingUnits(false);
    if (!res.ok) {
      toast({ title: "Failed to update units", variant: "destructive" });
      return;
    }
    router.refresh();
  }

  async function handleSavePexelsKey() {
    if (!pexelsKey.trim()) return;
    const res = await fetch("/api/settings/pexels-key", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ apiKey: pexelsKey }),
    });
    const json = await res.json();
    if (!res.ok || !json.data?.valid) {
      toast({ title: "That Pexels API key didn't validate", variant: "destructive" });
      return;
    }
    setPexelsKey("");
    toast({ title: "Pexels API key saved" });
  }

  async function handleSaveGoogleOAuth() {
    if (!googleClientId.trim() || !googleClientSecret.trim()) return;
    setSavingOAuth(true);
    const res = await fetch("/api/settings/google-oauth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId: googleClientId, clientSecret: googleClientSecret }),
    });
    setSavingOAuth(false);
    if (!res.ok) {
      toast({ title: "Failed to save Google OAuth credentials", variant: "destructive" });
      return;
    }
    setGoogleClientId("");
    setGoogleClientSecret("");
    setOauthSource("database");
    toast({ title: "Google OAuth credentials saved" });
  }

  async function handleClearGoogleOAuth() {
    setSavingOAuth(true);
    const res = await fetch("/api/settings/google-oauth", { method: "DELETE" });
    setSavingOAuth(false);
    if (!res.ok) {
      toast({ title: "Failed to revert to .env", variant: "destructive" });
      return;
    }
    const json = await res.json();
    setOauthSource(json.data.source);
    toast({ title: "Reverted to .env credentials" });
  }

  async function handleSaveSmtp() {
    const port = Number(smtpPort);
    if (!smtpHost.trim() || !smtpUser.trim() || !smtpPassword.trim() || !smtpFrom.trim() || !port) return;
    setSavingSmtp(true);
    const res = await fetch("/api/settings/smtp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        host: smtpHost,
        port,
        user: smtpUser,
        password: smtpPassword,
        from: smtpFrom,
        secure: smtpSecure,
      }),
    });
    setSavingSmtp(false);
    if (!res.ok) {
      toast({ title: "Failed to save SMTP settings", variant: "destructive" });
      return;
    }
    setSmtpPassword("");
    setIsSmtpConfigured(true);
    toast({ title: "SMTP settings saved" });
  }

  async function handleClearSmtp() {
    setSavingSmtp(true);
    const res = await fetch("/api/settings/smtp", { method: "DELETE" });
    setSavingSmtp(false);
    if (!res.ok) {
      toast({ title: "Failed to clear SMTP settings", variant: "destructive" });
      return;
    }
    setIsSmtpConfigured(false);
    toast({ title: "SMTP settings cleared" });
  }

  async function handleTestSmtp() {
    setTestingSmtp(true);
    const res = await fetch("/api/settings/smtp/test", { method: "POST" });
    setTestingSmtp(false);
    const json = await res.json();
    if (!res.ok) {
      toast({ title: json?.error?.message ?? "Test email failed", variant: "destructive" });
      return;
    }
    toast({ title: "Test email sent — check your inbox" });
  }

  async function handleSaveRum() {
    setSavingRum(true);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rum_enabled: rumEnabled ? "1" : "0",
        rum_application_id: rumApplicationId,
        rum_client_token: rumClientToken,
        rum_site: rumSite,
      }),
    });
    setSavingRum(false);
    if (!res.ok) {
      toast({ title: "Failed to save RUM settings", variant: "destructive" });
      return;
    }
    toast({ title: "RUM settings saved — takes effect on next page load" });
  }

  async function handleSaveKidsPin() {
    if (!/^\d{4,6}$/.test(kidsPin)) {
      toast({ title: "PIN must be 4-6 digits", variant: "destructive" });
      return;
    }
    const res = await fetch("/api/settings/kids-pin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: kidsPin }),
    });
    if (!res.ok) {
      toast({ title: "Failed to save PIN", variant: "destructive" });
      return;
    }
    setKidsPin("");
    toast({ title: "Kids mode PIN saved" });
  }

  async function handleFactoryReset() {
    if (!resetMode || resetConfirm !== "RESET") return;
    setResetting(true);
    const res = await fetch("/api/settings/factory-reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: resetMode, confirm: resetConfirm }),
    });
    setResetting(false);
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      toast({ title: "Reset failed", description: json?.error?.message, variant: "destructive" });
      return;
    }
    const wasFullReset = resetMode === "full";
    setResetMode(null);
    setResetConfirm("");
    if (wasFullReset) {
      router.push("/setup");
    } else {
      toast({ title: "Household data reset" });
      router.refresh();
    }
  }

  const hasScreens = Boolean(screensSection);
  const hasAssistants = Boolean(assistantsSection);
  const hasCalendarSync = Boolean(calendarSyncSection);
  const hasBackups = Boolean(backupsSection);
  const hasScheduledJobs = Boolean(scheduledJobsSection);
  const hasUpdates = Boolean(updatesSection);
  const visibleSections = useMemo(
    () =>
      SETTINGS_SECTIONS.filter((section) => {
        if (section.id === "screens") return hasScreens;
        if (section.id === "assistants") return hasAssistants;
        if (section.id === "google-calendar") return hasCalendarSync;
        if (section.id === "backups") return hasBackups;
        if (section.id === "scheduled-jobs") return hasScheduledJobs;
        if (section.id === "updates") return hasUpdates;
        return true;
      }),
    [hasScreens, hasAssistants, hasCalendarSync, hasBackups, hasScheduledJobs, hasUpdates],
  );

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
      <SettingsSectionNav sections={visibleSections} />
      <div className="min-w-0 flex-1 space-y-6">
      <SettingsSection
        id="users"
        title="Users"
        description="Manage logins — invite a family member, change roles, or remove access."
      >
        <Link href="/users">
          <Button type="button" variant="outline">
            Manage users
          </Button>
        </Link>
      </SettingsSection>

      {screensSection}

      <IdleScreenSection settings={initial} />

      {assistantsSection}

      <AppearanceSection settings={initial} />

      <SettingsSection id="navigation" title="Navigation layout">
        <p className="text-sm text-muted-foreground">
          &quot;Auto&quot; switches between the vertical sidebar and a horizontal bottom bar based on
          whether your screen is in landscape or portrait — rotate a tablet and it follows. Force a
          specific layout instead if you don&apos;t want it to change (e.g. a wall-mounted display
          that&apos;s always portrait but should still show the sidebar).
        </p>
        <Select value={navOrientation} onValueChange={handleChangeNavOrientation} disabled={savingNavOrientation}>
          <SelectTrigger className="w-80 max-w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="auto">Auto (follow screen orientation)</SelectItem>
            <SelectItem value="vertical">Always vertical sidebar</SelectItem>
            <SelectItem value="horizontal">Always horizontal bottom bar</SelectItem>
          </SelectContent>
        </Select>
      </SettingsSection>

      <Card id="household" className="scroll-mt-20">
        <CardHeader>
          <CardTitle className="text-base">Household &amp; meal planning</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <label className="block text-sm">
              Household name
              <Input value={householdName} onChange={(e) => setHouseholdName(e.target.value)} />
            </label>
            <label className="block text-sm">
              Household ZIP code{" "}
              <span className="font-normal text-muted-foreground">(powers the dashboard weather widget)</span>
              <Input
                placeholder="60614"
                inputMode="numeric"
                maxLength={5}
                value={householdLocation}
                onChange={(e) => setHouseholdLocation(e.target.value.replace(/\D/g, "").slice(0, 5))}
              />
            </label>
            <label className="block text-sm">
              Time zone{" "}
              <span className="font-normal text-muted-foreground">
                (decides what &quot;today&quot; is on the calendar, planner and shopping list)
              </span>
              <Input
                list="household-timezones"
                placeholder="America/Chicago"
                value={householdTimezone}
                onChange={(e) => setHouseholdTimezone(e.target.value.trim())}
                aria-invalid={timezoneInvalid}
                aria-describedby={timezoneInvalid ? "household-timezone-error" : undefined}
              />
              <datalist id="household-timezones">
                {timezones.map((tz) => (
                  <option key={tz} value={tz} />
                ))}
              </datalist>
            </label>
            {timezoneInvalid && (
              <p id="household-timezone-error" role="alert" className="text-xs text-destructive">
                Pick a time zone from the list, like America/Chicago.
              </p>
            )}
            {deviceTimezone && deviceTimezone !== householdTimezone && (
              <Button type="button" variant="outline" size="sm" onClick={() => setHouseholdTimezone(deviceTimezone)}>
                Use this device&apos;s time zone ({deviceTimezone})
              </Button>
            )}
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm">
                Weekday complexity max
                <Input
                  type="number"
                  min={1}
                  max={5}
                  value={weekdayMax}
                  onChange={(e) => setWeekdayMax(e.target.value)}
                />
              </label>
              <label className="block text-sm">
                Weekend complexity max
                <Input
                  type="number"
                  min={1}
                  max={5}
                  value={weekendMax}
                  onChange={(e) => setWeekendMax(e.target.value)}
                />
              </label>
            </div>
            <Button type="submit" disabled={saving || timezoneInvalid}>
              {saving ? "Saving..." : "Save settings"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card id="units" className="scroll-mt-20">
        <CardHeader>
          <CardTitle className="text-base">Units &amp; formats</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block text-sm">
            Temperature
            <Select
              value={unitTemperature}
              onValueChange={(v) => handleChangeUnit("unit_temperature", v)}
              disabled={savingUnits}
            >
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="fahrenheit">Fahrenheit (°F)</SelectItem>
                <SelectItem value="celsius">Celsius (°C)</SelectItem>
              </SelectContent>
            </Select>
          </label>
          <label className="block text-sm">
            Currency
            <Select
              value={unitCurrency}
              onValueChange={(v) => handleChangeUnit("unit_currency", v)}
              disabled={savingUnits}
            >
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="USD">US Dollar ($)</SelectItem>
                <SelectItem value="EUR">Euro (€)</SelectItem>
                <SelectItem value="GBP">British Pound (£)</SelectItem>
                <SelectItem value="CAD">Canadian Dollar (CA$)</SelectItem>
                <SelectItem value="AUD">Australian Dollar (A$)</SelectItem>
                <SelectItem value="JPY">Japanese Yen (¥)</SelectItem>
              </SelectContent>
            </Select>
          </label>
          <label className="block text-sm">
            Time format
            <Select
              value={timeFormat}
              onValueChange={(v) => handleChangeUnit("time_format", v)}
              disabled={savingUnits}
            >
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="12h">12-hour</SelectItem>
                <SelectItem value="24h">24-hour</SelectItem>
              </SelectContent>
            </Select>
          </label>
        </CardContent>
      </Card>

      <Card id="ai-providers" className="scroll-mt-20">
        <CardHeader>
          <CardTitle className="text-base">AI providers</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <label className="block text-sm">
              Active AI provider
              <span className="block text-sm font-normal text-muted-foreground">
                Which provider recipe generation and the calendar &quot;digitize a flyer&quot; feature use.
                Only takes effect once that provider&apos;s key below is configured.
              </span>
            </label>
            <Select value={activeProvider} onValueChange={handleSaveActiveProvider} disabled={savingProvider}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(AI_PROVIDER_META) as AiProvider[]).map((provider) => (
                  <SelectItem key={provider} value={provider}>
                    {AI_PROVIDER_META[provider].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            {(Object.keys(AI_PROVIDER_META) as AiProvider[]).map((provider) => {
              const meta = AI_PROVIDER_META[provider];
              const configured = aiKeyConfigured[provider];
              return (
                <div key={provider} className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">
                      {meta.label}
                    </span>
                    <Badge variant={configured ? "secondary" : "outline"} className="text-xs font-normal">
                      {configured ? "Configured" : "Not set"}
                    </Badge>
                  </div>
                  <div className="flex gap-2">
                    <Input
                      type="password"
                      placeholder={configured ? "Replace key…" : `${meta.label} API key`}
                      value={aiKeyInputs[provider]}
                      onChange={(e) => setAiKeyInputs((prev) => ({ ...prev, [provider]: e.target.value }))}
                    />
                    <Button
                      type="button"
                      onClick={() => handleSaveAiKey(provider)}
                      disabled={aiKeySaving[provider] || !aiKeyInputs[provider].trim()}
                    >
                      {aiKeySaving[provider] ? "Validating…" : "Save key"}
                    </Button>
                    {configured && (
                      <ConfirmDelete
                        name={`${meta.label} API key`}
                        title={`Clear ${meta.label} API key`}
                        description={`This deletes the saved ${meta.label} API key. Features using ${meta.label} will stop until you save another key. It can't be undone.`}
                        actionLabel="Clear key"
                        onConfirm={() => handleClearAiKey(provider)}
                        trigger={
                          <Button type="button" variant="outline" disabled={aiKeySaving[provider]}>
                            Clear
                          </Button>
                        }
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <SettingsSection id="pexels" title="Recipe photos (Pexels)">
        <p className="text-sm text-muted-foreground">
          Optional — lets you search stock photos for recipe cover images.
        </p>
        <div className="flex gap-2">
          <Input
            type="password"
            placeholder="Pexels API key"
            value={pexelsKey}
            onChange={(e) => setPexelsKey(e.target.value)}
          />
          <Button type="button" onClick={handleSavePexelsKey}>
            Save key
          </Button>
        </div>
      </SettingsSection>

      <SettingsSection id="google-oauth" title="Integrations — Google OAuth">
        <p className="text-sm text-muted-foreground">
          Used for &quot;Sign in with Google&quot; and Google Calendar sync.{" "}
          <span className="font-medium text-foreground">
            {oauthSource === "database"
              ? "Configured in these settings."
              : oauthSource === "env"
                ? "Configured in .env."
                : "Not configured yet."}
          </span>{" "}
          Values entered here take precedence over .env without a restart.
        </p>
        <label className="block text-sm">
          Client ID
          <Input
            placeholder="Google OAuth client ID"
            value={googleClientId}
            onChange={(e) => setGoogleClientId(e.target.value)}
          />
        </label>
        <label className="block text-sm">
          Client secret
          <Input
            type="password"
            placeholder="Google OAuth client secret"
            value={googleClientSecret}
            onChange={(e) => setGoogleClientSecret(e.target.value)}
          />
        </label>
        <div className="flex gap-2">
          <Button
            type="button"
            onClick={handleSaveGoogleOAuth}
            disabled={savingOAuth || !googleClientId.trim() || !googleClientSecret.trim()}
          >
            Save
          </Button>
          {oauthSource === "database" && (
            <ConfirmDelete
              name="Google OAuth credentials"
              title="Revert Google OAuth credentials"
              description="This deletes the Google OAuth credentials saved in Settings and falls back to your .env values. It can't be undone."
              actionLabel="Revert to .env"
              onConfirm={handleClearGoogleOAuth}
              trigger={
                <Button type="button" variant="outline" disabled={savingOAuth}>
                  Revert to .env
                </Button>
              }
            />
          )}
        </div>
      </SettingsSection>

      {calendarSyncSection}

      <SettingsSection id="email" title="Email (SMTP)">
        <p className="text-sm text-muted-foreground">
          Used to send password-reset emails. Point this at any SMTP relay you already have —
          Gmail, your own mail server, or a provider like Resend or SES.{" "}
          {isSmtpConfigured ? "Currently configured." : "Not configured yet."}
        </p>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            Host
            <Input value={smtpHost} onChange={(e) => setSmtpHost(e.target.value)} placeholder="smtp.example.com" />
          </label>
          <label className="block text-sm">
            Port
            <Input
              type="number"
              value={smtpPort}
              onChange={(e) => setSmtpPort(e.target.value)}
              placeholder="587"
            />
          </label>
        </div>
        <label className="block text-sm">
          Username
          <Input value={smtpUser} onChange={(e) => setSmtpUser(e.target.value)} />
        </label>
        <label className="block text-sm">
          Password
          <Input type="password" value={smtpPassword} onChange={(e) => setSmtpPassword(e.target.value)} />
        </label>
        <label className="block text-sm">
          From address
          <Input
            value={smtpFrom}
            onChange={(e) => setSmtpFrom(e.target.value)}
            placeholder="Home CMS <noreply@example.com>"
          />
        </label>
        <label className="flex min-h-(--touch-target) items-center gap-2 text-sm">
          <input type="checkbox" checked={smtpSecure} onChange={(e) => setSmtpSecure(e.target.checked)} />
          Use TLS (port 465)
        </label>
        <div className="flex gap-2">
          <Button type="button" onClick={handleSaveSmtp} disabled={savingSmtp}>
            {savingSmtp ? "Saving..." : "Save"}
          </Button>
          {isSmtpConfigured && (
            <>
              <Button type="button" variant="outline" onClick={handleTestSmtp} disabled={testingSmtp}>
                {testingSmtp ? "Sending..." : "Send test email"}
              </Button>
              <ConfirmDelete
                name="SMTP settings"
                title="Clear SMTP settings"
                description="This deletes the saved SMTP server settings and password. Password-reset emails will stop until you configure SMTP again. It can't be undone."
                actionLabel="Clear SMTP settings"
                onConfirm={handleClearSmtp}
                trigger={
                  <Button type="button" variant="ghost" disabled={savingSmtp}>
                    Clear
                  </Button>
                }
              />
            </>
          )}
        </div>
      </SettingsSection>

      <SettingsSection id="observability" title="Observability">
        <ObservabilityStatusTable
          otelStatus={otelStatus}
          rumEnabled={rumEnabled}
          rumSite={rumSite}
        />

        <div className="space-y-4 border-t pt-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">Datadog RUM (browser monitoring)</p>
            <label className="flex min-h-(--touch-target) items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={rumEnabled}
                onChange={(e) => setRumEnabled(e.target.checked)}
              />
              Enabled
            </label>
          </div>
          <label className="block text-sm">
            Application ID
            <Input value={rumApplicationId} onChange={(e) => setRumApplicationId(e.target.value)} />
          </label>
          <label className="block text-sm">
            Client token
            <Input
              type="password"
              value={rumClientToken}
              onChange={(e) => setRumClientToken(e.target.value)}
            />
          </label>
          <label className="block text-sm">
            Site
            <Input value={rumSite} onChange={(e) => setRumSite(e.target.value)} placeholder="datadoghq.com" />
          </label>
          <Button type="button" onClick={handleSaveRum} disabled={savingRum}>
            {savingRum ? "Saving..." : "Save"}
          </Button>
        </div>
      </SettingsSection>

      <CustomCodeSection initialCode={initial.custom_code ?? ""} disabledOnServer={customCodeDisabled} />

      <SettingsSection id="kids-pin" title="Kids mode PIN">
        <p className="text-sm text-muted-foreground">
          Required to exit kids mode on the mobile app.
        </p>
        <div className="flex gap-2">
          <Input
            type="password"
            inputMode="numeric"
            placeholder="4-6 digit PIN"
            value={kidsPin}
            onChange={(e) => setKidsPin(e.target.value)}
          />
          <Button type="button" onClick={handleSaveKidsPin}>
            Save PIN
          </Button>
        </div>
      </SettingsSection>

      {backupsSection}

      {scheduledJobsSection}

      {updatesSection}

      <SettingsSection id="danger-zone" title="Danger zone" tone="danger">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
          <div>
            <p className="text-sm font-medium">Reset household data</p>
            <p className="text-sm text-muted-foreground">
              Delete everything the household has added. Keeps logins, kitchen screens and integrations.
            </p>
          </div>
          <Button variant="destructive" onClick={() => setResetMode("data-only")}>
            Reset data
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
          <div>
            <p className="text-sm font-medium">Full factory reset</p>
            <p className="text-sm text-muted-foreground">
              Wipe everything, including logins and settings. Returns to first-run setup.
            </p>
          </div>
          <Button variant="destructive" onClick={() => setResetMode("full")}>
            Factory reset
          </Button>
        </div>
      </SettingsSection>

      <Dialog open={resetMode !== null} onOpenChange={(open) => !open && setResetMode(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{resetMode ? RESET_COPY[resetMode].title : ""}</DialogTitle>
            <DialogDescription>{resetMode ? RESET_COPY[resetMode].description : ""}</DialogDescription>
          </DialogHeader>
          <label className="block text-sm">
            Type <span className="font-mono font-semibold">RESET</span> to confirm
            <Input value={resetConfirm} onChange={(e) => setResetConfirm(e.target.value)} />
          </label>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setResetMode(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleFactoryReset}
              disabled={resetting || resetConfirm !== "RESET"}
            >
              {resetting ? "Resetting..." : "Confirm reset"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
    </div>
  );
}
