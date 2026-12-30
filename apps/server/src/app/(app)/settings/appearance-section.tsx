"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import {
  DEFAULT_THEME,
  MEMBER_COLORS,
  THEME_PRESETS,
  parseTheme,
  type ThemeCorners,
  type ThemeMode,
  type ThemeModeSetting,
  type ThemeSettings,
  type ThemeSurface,
} from "@home-cms/shared";
import { MemberDot } from "@/components/member-dot";
import { SettingsSection } from "@/components/settings-section";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { themeVars } from "@/lib/theme-css";
import { useReliableRefresh } from "@/lib/use-reliable-refresh";
import { cn } from "@/lib/utils";

const MODES: Record<ThemeModeSetting, string> = { light: "Light", dark: "Dark", auto: "Match each device" };
const SURFACES: Record<ThemeSurface, string> = { warm: "Warm", neutral: "Neutral", cool: "Cool" };
const CORNERS: Record<ThemeCorners, string> = { sharp: "Sharp", soft: "Soft", round: "Round" };

const isPreset = (theme: ThemeSettings, preset: (typeof THEME_PRESETS)[number]) =>
  theme.surface === preset.surface && theme.accent === preset.accent && theme.corners === preset.corners;

function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <Field label={label}>
      {(control) => (
        <Select value={value} onValueChange={(next) => onChange(next as T)}>
          <SelectTrigger {...control}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.entries(options) as [T, string][]).map(([id, name]) => (
              <SelectItem key={id} value={id}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </Field>
  );
}

/** A piece of the app in the chosen theme. A picture, so nothing in it can be used or read out. */
function ThemePreview({ theme, mode }: { theme: ThemeSettings; mode: ThemeMode }) {
  return (
    <div
      aria-hidden
      data-testid={`theme-preview-${mode}`}
      style={themeVars(theme, mode)}
      className="min-w-0 flex-1 space-y-3 rounded-lg border border-border bg-background p-4 text-sm text-foreground"
    >
      <div className="flex gap-1">
        <span className="rounded-md bg-primary-light px-3 py-1.5 font-medium text-primary-text">Today</span>
        <span className="px-3 py-1.5 text-muted-foreground">Week</span>
      </div>
      <div className="space-y-2 rounded-lg border border-border bg-card p-3">
        <p className="font-medium">Taco night</p>
        <p className="text-muted-foreground">Ready in 30 minutes</p>
        <p className="flex items-center gap-2">
          <MemberDot color={MEMBER_COLORS[0]} />
          Set the table
        </p>
      </div>
      <span className="inline-flex rounded-md bg-primary px-3 py-2 font-medium text-primary-foreground">Add a meal</span>
    </div>
  );
}

/** Settings > Appearance: the household's theme, for the web app and kitchen screens. */
export function AppearanceSection({ settings }: { settings: Record<string, string> }) {
  const refresh = useReliableRefresh(settings);
  const { toast } = useToast();
  const [saved, setSaved] = useState(() => parseTheme(settings.theme));
  const [theme, setTheme] = useState(saved);
  const [saving, setSaving] = useState(false);
  const changed = JSON.stringify(theme) !== JSON.stringify(saved);
  const change = (part: Partial<ThemeSettings>) => setTheme((current) => ({ ...current, ...part }));

  async function save() {
    setSaving(true);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ theme: JSON.stringify(theme) }),
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) {
      toast({ title: "Couldn't save the theme", variant: "destructive" });
      return;
    }
    setSaved(theme);
    toast({ title: "Theme saved" });
    refresh(); // the root layout puts the theme on the page
  }

  return (
    <SettingsSection
      id="appearance"
      title="Appearance"
      description="One look for the whole household, on the web app and kitchen screens. Each person's own color stays the same."
    >
      <div role="group" aria-label="Themes" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {THEME_PRESETS.map((preset) => {
          const selected = isPreset(theme, preset);
          const { id, name, ...look } = preset;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              onClick={() => change(look)}
              className={cn(
                "flex min-h-12 items-center gap-2 rounded-md border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                selected ? "border-foreground font-medium" : "border-input hover:bg-secondary",
              )}
            >
              <span
                aria-hidden
                style={themeVars({ ...theme, ...look }, theme.mode === "dark" ? "dark" : "light")}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border border-border bg-background"
              >
                <span className="h-3.5 w-3.5 rounded-full bg-primary" />
              </span>
              <span className="flex-1 text-left">{name}</span>
              {selected && <Check className="h-4 w-4 shrink-0" aria-hidden />}
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Choice label="Light or dark" options={MODES} value={theme.mode} onChange={(mode) => change({ mode })} />
        <Choice label="Background" options={SURFACES} value={theme.surface} onChange={(surface) => change({ surface })} />
        <Choice label="Corners" options={CORNERS} value={theme.corners} onChange={(corners) => change({ corners })} />
        <Field label="Accent color" helper="Made darker or lighter where text needs it">
          {(control) => (
            <input
              {...control}
              type="color"
              value={theme.accent}
              onChange={(event) => change({ accent: event.target.value.toLowerCase() })}
              className="block h-9 min-h-(--touch-target) w-full cursor-pointer rounded-md border border-input bg-background p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            />
          )}
        </Field>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        {theme.mode !== "dark" && <ThemePreview theme={theme} mode="light" />}
        {theme.mode !== "light" && <ThemePreview theme={theme} mode="dark" />}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={save} loading={saving} disabled={!changed}>
          Save theme
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => setTheme(DEFAULT_THEME)}
          disabled={saving || JSON.stringify(theme) === JSON.stringify(DEFAULT_THEME)}
        >
          Back to the default
        </Button>
      </div>
    </SettingsSection>
  );
}
