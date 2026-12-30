import { cookies } from "next/headers";
import { PageBody } from "@/components/page-body";
import { PageHeader } from "@/components/page-header";
import { hasRole } from "@/lib/auth/rbac";
import { requireUserOrDevice } from "@/lib/auth/session";
import { householdTimeZone, householdToday } from "@/lib/date-household";
import { db } from "@/lib/db/client";
import { familyMembers } from "@/lib/db/schema";
import { getPolls } from "@/lib/polls/service";
import { pollViewer } from "@/lib/polls/viewer";
import { PollsView } from "./polls-view";

export default async function PollsPage() {
  const actor = await requireUserOrDevice();
  const user = actor.kind === "user" ? actor.user : null;
  const members = await db.select().from(familyMembers);
  const viewer = await pollViewer(user, (await cookies()).get("kiosk_mode")?.value);

  return (
    <PageBody>
      <PageHeader title="Polls" description="Decide together. The result shows when a poll ends." />
      <PollsView
        polls={await getPolls(viewer.memberId)}
        members={members.map(({ id, name, avatarColor }) => ({ id, name, avatarColor }))}
        viewer={viewer}
        canManage={user !== null && hasRole(user, "family_manager")}
        timeZone={await householdTimeZone()}
        today={await householdToday()}
      />
    </PageBody>
  );
}
