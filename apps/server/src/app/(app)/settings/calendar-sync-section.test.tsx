import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/components/ui/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));

import { CalendarSyncSection } from "./calendar-sync-section";

const off = { enabled: false, calendarId: null, ownerName: null, isOwner: false };
const render = (props: Partial<React.ComponentProps<typeof CalendarSyncSection>>) =>
  renderToStaticMarkup(<CalendarSyncSection oauthConfigured connected initial={off} {...props} />);

describe("CalendarSyncSection", () => {
  it("leads through the steps in order: OAuth client, Google account, calendar", () => {
    const noClient = render({ oauthConfigured: false, connected: false });
    expect(noClient).toContain('href="#google-oauth"');
    expect(noClient).not.toContain("Turn on sync");

    const notConnected = render({ connected: false });
    expect(notConnected).toContain("Connect with Google");
    expect(notConnected).not.toContain("Turn on sync");

    const ready = render({});
    expect(ready).toContain("Everyone in the household will see this calendar");
    expect(ready).toMatch(/<button[^>]*disabled=""[^>]*>Turn on sync/);
  });

  it("says whose account is used, and can always be turned off", () => {
    const mine = render({ initial: { enabled: true, calendarId: "family", ownerName: "Alex", isOwner: true } });
    expect(mine).toContain("with your Google account");
    expect(mine).toContain("Turn off sync");
    expect(mine).not.toContain("Use this calendar");

    const theirs = render({ connected: false, initial: { enabled: true, calendarId: "x", ownerName: "Sam", isOwner: false } });
    expect(theirs).toContain("with Sam&#x27;s Google account");
    expect(theirs).toContain("Turn off sync");

    const gone = render({ initial: { enabled: true, calendarId: "x", ownerName: null, isOwner: false } });
    expect(gone).toContain("nobody&#x27;s Google account is connected");
  });
});
