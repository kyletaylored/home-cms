import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SettingsForm } from "./settings-form";
import {
  BOTTOM_SCROLL_THRESHOLD_PX,
  SETTINGS_SECTIONS,
  SettingsSectionNav,
  isNearPageBottom,
} from "./settings-section-nav";
import { ScheduledJobsSection } from "./scheduled-jobs-section";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

function renderSettingsForm(props?: Partial<React.ComponentProps<typeof SettingsForm>>) {
  return renderToStaticMarkup(
    <SettingsForm
      initial={{}}
      googleOAuthSource="none"
      smtpConfigured={false}
      aiKeysConfigured={{ gemini: false, openai: false, anthropic: false }}
      initialNavOrientation="auto"
      otelStatus={{ enabled: false, endpoint: null }}
      {...props}
    />,
  );
}

function extractNavHrefs(html: string): string[] {
  const navMatch = html.match(/<nav[^>]*aria-label="Settings sections"[^>]*>([\s\S]*?)<\/nav>/);
  if (!navMatch) return [];
  return Array.from(navMatch[1].matchAll(/href="(#[^"]+)"/g), (match) => match[1]);
}

describe("SettingsSectionNav", () => {
  it("renders accessible landmark with active item and touch-target links", () => {
    const html = renderToStaticMarkup(<SettingsSectionNav sections={SETTINGS_SECTIONS} />);

    expect(html).toContain('aria-label="Settings sections"');
    expect(html).toContain('aria-current="location"');

    const links = Array.from(html.matchAll(/<a\b[^>]*>/g), (match) => match[0]);
    expect(links.length).toBe(SETTINGS_SECTIONS.length);
    for (const link of links) {
      expect(link).toContain("min-h-(--touch-target)");
      expect(link).toContain("focus-visible:ring-2");
    }

    const activeMatches = html.match(/aria-current="location"/g) ?? [];
    expect(activeMatches).toHaveLength(1);
    expect(links[0]).toContain('aria-current="location"');
    expect(links[0]).toContain('href="#users"');
  });

  it("matches every nav link href to a real section id with scroll-mt-20 on SettingsForm", () => {
    const html = renderSettingsForm({
      screensSection: <div id="screens" className="scroll-mt-20">Screens</div>,
      assistantsSection: <div id="assistants" className="scroll-mt-20">Assistants</div>,
      calendarSyncSection: <div id="google-calendar" className="scroll-mt-20">Google Calendar</div>,
      backupsSection: <div id="backups" className="scroll-mt-20">Backups</div>,
      scheduledJobsSection: <ScheduledJobsSection initialJobs={[]} />,
      updatesSection: <div id="updates" className="scroll-mt-20">Updates</div>,
    });

    const hrefs = extractNavHrefs(html);
    expect(hrefs.length).toBe(SETTINGS_SECTIONS.length);

    for (const href of hrefs) {
      const id = href.slice(1);
      const elementMatch = html.match(new RegExp(`<[^>]*\\bid="${id}"[^>]*>`));
      expect(elementMatch, `Expected element with id="${id}"`).not.toBeNull();
      expect(elementMatch?.[0], `Expected scroll-mt-20 on #${id}`).toContain("scroll-mt-20");
    }
  });

  it("omits optional sections from the nav when not rendered", () => {
    const html = renderSettingsForm();
    const hrefs = extractNavHrefs(html);

    expect(hrefs).not.toContain("#screens");
    expect(hrefs).not.toContain("#assistants");
    expect(hrefs).not.toContain("#google-calendar");
    expect(hrefs).not.toContain("#backups");
    expect(hrefs).not.toContain("#scheduled-jobs");
    expect(hrefs).not.toContain("#updates");
    expect(hrefs.length).toBe(SETTINGS_SECTIONS.length - 6);
  });

  it("detects when scrolled near the bottom of the page", () => {
    expect(BOTTOM_SCROLL_THRESHOLD_PX).toBe(40);
    expect(isNearPageBottom(800, 1200, 2000)).toBe(true);
    expect(isNearPageBottom(800, 1160, 2000)).toBe(true);
    expect(isNearPageBottom(800, 1159, 2000)).toBe(false);
    expect(isNearPageBottom(800, 0, 2000)).toBe(false);
    expect(isNearPageBottom(800, 0, 0)).toBe(false);
  });
});
