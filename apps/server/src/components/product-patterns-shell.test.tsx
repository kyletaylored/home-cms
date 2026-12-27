import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AppHeader, AppSidebar } from "./app-shell";
import { BottomNavView, SidebarNavView } from "./app-nav";
import { AuthCard } from "./auth-card";
import { ErrorPanel } from "./error-panel";
import { PageSkeleton } from "./page-skeleton";
import { SettingsSection } from "./settings-section";

describe("app navigation", () => {
  it("marks the current page, and keeps a parent lit on a child page", () => {
    const html = renderToStaticMarkup(<SidebarNavView pathname="/recipes/12" />);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-current="page"[^>]*href="\/recipes"|href="\/recipes"[^>]*aria-current="page"/);
  });

  it("hides Settings from a household member and from kiosk mode", () => {
    expect(renderToStaticMarkup(<SidebarNavView pathname="/" />)).not.toContain("/settings");
    expect(renderToStaticMarkup(<SidebarNavView pathname="/" canOpenSettings kiosk />)).not.toContain("/settings");
    expect(renderToStaticMarkup(<SidebarNavView pathname="/" canOpenSettings />)).toContain("/settings");
  });

  it("phone bar shows four daily tabs plus More", () => {
    const html = renderToStaticMarkup(<BottomNavView pathname="/calendar" canOpenSettings />);
    expect(html.match(/<a /g)).toHaveLength(4);
    expect(html).toContain("More");
  });

  it("lights More when the current page lives in it", () => {
    const html = renderToStaticMarkup(<BottomNavView pathname="/recipes" />);
    expect(html).toMatch(/<button[^>]*text-primary-text/);
  });

  it("kiosk bar has no More", () => {
    expect(renderToStaticMarkup(<BottomNavView pathname="/" kiosk />)).not.toContain("More");
  });
});

describe("app shell", () => {
  it("renders the rail and a labelled profile link", () => {
    const html = renderToStaticMarkup(
      <>
        <AppSidebar>
          <span>nav</span>
        </AppSidebar>
        <AppHeader householdName="Home" userName="Sam" logout={<button>Log out</button>} />
      </>,
    );
    expect(html).toContain("<aside");
    expect(html).toContain('aria-label="View profile"');
    expect(html).toContain("Home");
  });
});

describe("signed-out and error pieces", () => {
  it("AuthCard has one h1 and a width", () => {
    const html = renderToStaticMarkup(
      <AuthCard title="Sign in" description="Welcome" width="md">
        <p>form</p>
      </AuthCard>,
    );
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("max-w-md");
  });

  it("ErrorPanel announces and renders its actions", () => {
    const html = renderToStaticMarkup(<ErrorPanel title="Oops" description="Try again" actions={<button>Retry</button>} />);
    expect(html).toContain('role="alert"');
    expect(html).toContain("Retry");
  });

  it("PageSkeleton is busy and labelled", () => {
    const html = renderToStaticMarkup(<PageSkeleton />);
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("Loading");
  });

  it("SettingsSection danger tone uses the destructive title", () => {
    const html = renderToStaticMarkup(
      <SettingsSection title="Danger zone" tone="danger">
        <p>x</p>
      </SettingsSection>,
    );
    expect(html).toContain("text-destructive");
  });
});
