import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AppHeader, AppSidebar } from "@/components/app-shell";
import { BottomNavView, SidebarNavView } from "@/components/app-nav";
import { AuthCard } from "@/components/auth-card";
import { EmptyState } from "@/components/empty-state";
import { ErrorPanel } from "@/components/error-panel";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { SettingsSection } from "@/components/settings-section";
import { ScreenShots } from "./screen-shots";
import { FORCE_FOCUS } from "./force";
import { Code, Section, Specimen } from "./specimen";

const noop = () => {};

/** A 375 px wide stand-in for a phone, so the bottom bar shows at its real width. */
function PhoneFrame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`w-[375px] max-w-full overflow-hidden rounded-lg border bg-background ${className ?? ""}`}>
      {children}
    </div>
  );
}

export function AppShellSection() {
  return (
    <Section
      id="app-shell"
      title="App shell and navigation"
      description="Every signed-in screen sits inside the same frame: a left rail and a top bar on a tablet or desktop, a top bar and four tabs on a phone. Settings sits at the bottom of the rail."
    >
      <ScreenShots screen="dashboard" title="The dashboard inside the app shell" />
      <div className="grid gap-6 md:grid-cols-2">
        <Specimen
          label="AppSidebar + SidebarNavView + AppHeader"
          source="components/app-shell.tsx, components/app-nav.tsx"
          rule="The rail groups links by what a family does and keeps Settings last. The top bar holds the household name, the bell, your profile and log out."
          stageClassName="p-0"
        >
          <div className="flex h-[26rem] overflow-hidden rounded-lg">
            <AppSidebar className="h-full">
              <SidebarNavView pathname="/recipes/12" canOpenSettings />
            </AppSidebar>
            <div className="min-w-0 flex-1 bg-background">
              <AppHeader
                householdName="The Hendersons"
                userName="Sam Henderson"
                logout={<Button variant="ghost" size="sm">Log out</Button>}
                notifications={null}
              />
            </div>
          </div>
        </Specimen>
        <Specimen
          label="Current page"
          source="aria-current=page"
          rule="The current link has a light accent fill, accent text and aria-current. A child page (a recipe) keeps its parent lit. Colour is never the only cue: the label stays beside the icon."
          stageClassName="flex h-[26rem] justify-center"
        >
          <div className="w-24">
            <SidebarNavView pathname="/planner" />
          </div>
        </Specimen>
        <Specimen
          label="Focus"
          source="focus-visible:ring-2"
          rule="Every link shows the focus ring from the keyboard. The ring is the accent ring token, never removed."
        >
          <div className={`w-24 ${FORCE_FOCUS}`}>
            <SidebarNavView pathname="/dashboard" />
          </div>
        </Specimen>
        <Specimen
          label="Kiosk rail"
          source="kiosk"
          rule="A wall display shows five links, no Settings, and 64px targets. Fewer icons is the point."
          stageClassName="flex h-[26rem] justify-center"
        >
          <div className="w-24">
            <SidebarNavView pathname="/chores" kiosk canOpenSettings />
          </div>
        </Specimen>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Specimen
          label="BottomNavView"
          source="components/app-nav.tsx"
          rule="On a phone the bar holds four daily tabs and More, five targets at least 56px tall. Five is what fits at 375px with a label under each icon, so every other link goes in More."
        >
          <PhoneFrame>
            <BottomNavView pathname="/calendar" className="flex" canOpenSettings />
          </PhoneFrame>
        </Specimen>
        <Specimen
          label="More is current"
          source="restActive"
          rule="When the current page lives in More (Recipes, Settings), the More tab takes the current style so the bar never shows nothing lit."
        >
          <PhoneFrame>
            <BottomNavView pathname="/recipes" className="flex" canOpenSettings />
          </PhoneFrame>
        </Specimen>
        <Specimen
          label="Kiosk bar"
          source="kiosk"
          rule="The trimmed kiosk set fits as five tabs on its own, so there is no More."
        >
          <PhoneFrame>
            <BottomNavView pathname="/dashboard" className="flex" kiosk canOpenSettings />
          </PhoneFrame>
        </Specimen>
        <Specimen
          label="Household member"
          source="managersOnly"
          rule="Links a person cannot open are hidden, not disabled. Settings is for admins and family managers, so a household member sees four tabs and More with no Settings in it."
        >
          <PhoneFrame>
            <BottomNavView pathname="/planner" className="flex" />
          </PhoneFrame>
        </Specimen>
      </div>
      <p className="text-sm text-muted-foreground">
        The app layout shows the rail or the bar by screen orientation (<Code>landscape:</Code>) unless a person
        forces one in Settings. The page area has a loading state (<Code>loading.tsx</Code>), shown under Offline and
        errors.
      </p>
    </Section>
  );
}

export function SettingsScreenSection() {
  return (
    <Section
      id="settings"
      title="Settings"
      description="One column of cards, each a group of related controls with a plain title. Family managers see only AI assistants. Profile uses the same page header and the same field pattern."
    >
      <ScreenShots screen="settings" title="Settings" />
      <div className="grid gap-6 md:grid-cols-2">
        <Specimen
          label="PageHeader + SettingsSection"
          source="components/page-header.tsx, components/settings-section.tsx"
          rule="A page title, then cards. Each card has a short title, one line saying what it does, then the controls. Settings save when a control changes, with a toast to confirm."
        >
          <div className="space-y-4">
            <PageHeader title="Settings" className="mb-0" />
            <SettingsSection
              title="Navigation layout"
              description="Auto follows the screen orientation. Force a layout for a display that never rotates."
            >
              <Select defaultValue="auto">
                <SelectTrigger className="w-64" aria-label="Navigation layout">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Auto (follow screen orientation)</SelectItem>
                  <SelectItem value="vertical">Always vertical sidebar</SelectItem>
                  <SelectItem value="horizontal">Always horizontal bottom bar</SelectItem>
                </SelectContent>
              </Select>
            </SettingsSection>
          </div>
        </Specimen>
        <Specimen
          label="Saving, disabled"
          source="disabled"
          rule="While a change saves, its control is disabled and a loading button keeps its width. Never hide the control."
        >
          <SettingsSection title="Kids mode PIN" description="Required to exit kids mode on the mobile app.">
            <div className="flex gap-2">
              <Input type="password" inputMode="numeric" placeholder="4-6 digit PIN" aria-label="Kids mode PIN" disabled />
              <Button type="button" loading>
                Save PIN
              </Button>
            </div>
          </SettingsSection>
        </Specimen>
        <Specimen
          label="Secret saved, error"
          source="Badge, Alert"
          rule="Never show a saved key. Say it is saved with a badge and let the person replace it. A failed save shows an inline error with the reason, beside the field."
        >
          <SettingsSection title="AI providers">
            <div className="space-y-3">
              <Field label="Gemini API key" error="That key was rejected. Check it and try again.">
                {(c) => (
                  <div className="flex items-center gap-2">
                    <Input {...c} type="password" defaultValue="" placeholder="Paste a new key" />
                    <Badge variant="secondary">Saved</Badge>
                  </div>
                )}
              </Field>
            </div>
          </SettingsSection>
        </Specimen>
        <Specimen
          label='SettingsSection tone="danger"'
          source="components/settings-section.tsx"
          rule="Irreversible actions go last in a danger card, one row each, with a destructive button that opens a type-to-confirm dialog."
        >
          <SettingsSection title="Danger zone" tone="danger">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
              <div>
                <p className="text-sm font-medium">Reset household data</p>
                <p className="text-sm text-muted-foreground">Delete everything the household has added.</p>
              </div>
              <Button variant="destructive">Reset data</Button>
            </div>
          </SettingsSection>
        </Specimen>
        <Specimen
          label="Loading"
          source="components/page-skeleton.tsx"
          rule="Settings shows a narrow skeleton the size of the page, with a screen-reader label, until its data is in."
        >
          <PageSkeleton narrow blocks={1} />
        </Specimen>
        <Specimen
          label="Household member"
          source="components/empty-state.tsx"
          rule="Settings redirects a member to the planner. Where a person can see a screen but not use it, say who can."
        >
          <EmptyState variant="no-permission" title="Only admins can change settings" description="Ask an admin in your household." />
        </Specimen>
      </div>
    </Section>
  );
}

export function OnboardingSection() {
  return (
    <Section
      id="onboarding"
      title="Onboarding and sign-in"
      description="Signed-out screens are one centred card on a quiet background: setup the first time, then sign in, forgot password and reset password. Each has one primary action."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <ScreenShots screen="setup" title="First-run setup" />
        <ScreenShots screen="login" title="Sign in" />
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <Specimen
          label="AuthCard, sign in"
          source="components/auth-card.tsx"
          rule="The logo mark, a sentence-case title, then the form. Labels sit above fields. The submit button is full width and disabled until the form can be sent."
          stageClassName="p-0"
        >
          <AuthCard title="Sign in to Home CMS" fullScreen={false}>
            <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
              <Field label="Username or email">{(c) => <Input {...c} autoComplete="username" />}</Field>
              <Field label="Password">{(c) => <Input {...c} type="password" autoComplete="current-password" />}</Field>
              <div className="flex items-center gap-2">
                <Checkbox id="design-remember" defaultChecked />
                <Label htmlFor="design-remember">Remember me</Label>
              </div>
              <Button type="submit" className="w-full" disabled>
                Sign in
              </Button>
              <Button type="button" variant="outline" className="w-full">
                Sign in with Google
              </Button>
            </form>
          </AuthCard>
        </Specimen>
        <Specimen
          label="Error and submitting"
          source="Alert, Button loading"
          rule="A failed sign-in shows an error alert above the fields, in words (what failed, then what to do). While it sends, the button shows a spinner and cannot be pressed twice."
          stageClassName="p-0"
        >
          <AuthCard title="Sign in to Home CMS" fullScreen={false}>
            <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
              <Alert variant="error">Wrong username or password.</Alert>
              <Field label="Username or email">{(c) => <Input {...c} defaultValue="sam" />}</Field>
              <Field label="Password">{(c) => <Input {...c} type="password" defaultValue="password" />}</Field>
              <Button type="submit" className="w-full" loading>
                Sign in
              </Button>
            </form>
          </AuthCard>
        </Specimen>
        <Specimen
          label='AuthCard width="md", setup step'
          source="components/auth-card.tsx"
          rule="Setup runs four short steps and says where you are in the description (Step 2 of 4). Back is the outline button and Next the primary, side by side. Optional fields say so in a helper."
          stageClassName="p-0"
        >
          <AuthCard title="Welcome to Home CMS" description="Step 2 of 4" width="md" fullScreen={false}>
            <div className="space-y-4">
              <Field label="Your name">{(c) => <Input {...c} defaultValue="Sam Henderson" />}</Field>
              <Field label="Email" helper="Optional, for password recovery">
                {(c) => <Input {...c} type="email" />}
              </Field>
              <div className="flex gap-2">
                <Button variant="outline" className="w-full">
                  Back
                </Button>
                <Button className="w-full" disabled>
                  Next
                </Button>
              </div>
            </div>
          </AuthCard>
        </Specimen>
        <Specimen
          label="Confirmation and field error"
          source="Alert variant=success, Field error"
          rule="A completed step says so in an alert at the top of the card. A field error sits under its field with an icon and says what to change."
          stageClassName="p-0"
        >
          <AuthCard title="Set a new password" fullScreen={false}>
            <div className="space-y-4">
              <Alert variant="success">Password reset. Sign in with your new password.</Alert>
              <Field label="Confirm new password" error="Passwords don't match">
                {(c) => <Input {...c} type="password" defaultValue="hunter2hunter2" />}
              </Field>
            </div>
          </AuthCard>
        </Specimen>
        <Specimen
          label="Focus"
          source="focus-visible:ring-2"
          rule="Inputs, links and buttons show the focus ring from the keyboard. Forgot password is a real link with its own ring."
        >
          <div className={`space-y-3 ${FORCE_FOCUS}`}>
            <Field label="Password">{(c) => <Input {...c} type="password" />}</Field>
            <a href="#onboarding" className="inline-block rounded-sm text-sm text-muted-foreground">
              Forgot password?
            </a>
          </div>
        </Specimen>
      </div>
    </Section>
  );
}

export function OfflineAndErrorsSection() {
  return (
    <Section
      id="offline-and-errors"
      title="Offline and errors"
      description="When something fails the screen says what happened and offers one way forward. There are four layers: an inline error, a section that could not load, a page that failed, and a page that does not exist."
    >
      <ScreenShots screen="not-found" title="Page not found" />
      <div className="grid gap-6 md:grid-cols-2">
        <Specimen
          label="ErrorPanel, not found"
          source="components/error-panel.tsx, app/not-found.tsx"
          rule="Name what is missing and offer the way home. The panel is centred, with no illustration."
        >
          <ErrorPanel
            title="Page not found"
            description="The page you're looking for doesn't exist, or may have moved."
            actions={<Button>Back to Home CMS</Button>}
          />
        </Specimen>
        <Specimen
          label="Page failed"
          source="components/route-error.tsx"
          rule="Every page group has an error boundary, so a failure stays inside the shell. Say something went wrong in plain words, never with the error's own message, then show the error code from the server log. Try again refetches the page. The root boundary also offers Home."
        >
          <ErrorPanel
            title="Something went wrong"
            description="Try again, or reload the page if that doesn't help."
            code="2338184127"
            actions={
              <>
                <Button variant="outline">Home</Button>
                <Button>Try again</Button>
              </>
            }
          />
        </Specimen>
        <Specimen
          label="Section could not load"
          source="components/empty-state.tsx"
          rule="When one part of a page fails, replace only that part with the unavailable state and a retry. The rest of the page keeps working."
        >
          <EmptyState
            variant="unavailable"
            title="Calendar could not load"
            description="Check the connection to Google and try again."
            action={<Button variant="outline">Try again</Button>}
          />
        </Specimen>
        <Specimen
          label="Inline error"
          source="components/ui/alert.tsx"
          rule="A failed save or send keeps the person's input and shows an error alert with the reason. A toast alone is not enough."
        >
          <Alert variant="error" title="Could not save" action={<Button size="sm" variant="outline">Try again</Button>}>
            The server did not answer. Your changes are still here.
          </Alert>
        </Specimen>
        <Specimen
          label="Loading"
          source="components/page-skeleton.tsx"
          rule="A page shows a skeleton the size of its content while data loads, with aria-busy and a Loading label for screen readers. No spinner covers the page."
        >
          <PageSkeleton blocks={2} />
        </Specimen>
      </div>
      <p className="text-sm text-muted-foreground">
        There is no offline screen yet and no service worker. If the server cannot be reached, a request fails and the
        page that sent it shows its inline error; a page load shows the browser&apos;s own error.
      </p>
      <p className="text-sm text-muted-foreground">
        The root layout failure (<Code>global-error.tsx</Code>) cannot load the app styles, so it is plain HTML with
        inline styles. It is the one place hardcoded values are allowed, and it only shows if the layout itself throws.
      </p>
    </Section>
  );
}
