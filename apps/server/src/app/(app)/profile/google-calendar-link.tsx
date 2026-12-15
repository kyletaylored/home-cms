import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function GoogleCalendarLink({ connected }: { connected: boolean }) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between pt-6">
        <div>
          <p className="text-sm font-medium">Calendar sync</p>
          <p className="text-xs text-muted-foreground">
            {connected
              ? "Connected — your weekly meal plan can sync to Google Calendar."
              : "Connect with Google to sync your weekly meal plan — calendar access is just a permission on the same account."}
          </p>
        </div>
        <Button asChild variant={connected ? "outline" : "default"}>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- full-page navigation into NextAuth's own route handler, not an app route Link can optimize */}
          <a href="/api/google-auth/signin/google-calendar?callbackUrl=/profile">
            Connect with Google
          </a>
        </Button>
      </CardContent>
    </Card>
  );
}
