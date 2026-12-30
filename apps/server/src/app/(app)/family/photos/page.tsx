import { PageBody } from "@/components/page-body";
import { requireUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/rbac";
import { householdTimeZone } from "@/lib/date-household";
import { db } from "@/lib/db/client";
import { familyMembers } from "@/lib/db/schema";
import { getPhotos } from "@/lib/photos/service";
import { PhotosView } from "./photos-view";

export default async function PhotosPage() {
  const user = await requireUser();
  const members = await db
    .select({ id: familyMembers.id, name: familyMembers.name, userId: familyMembers.userId })
    .from(familyMembers);

  return (
    <PageBody>
      <PhotosView
        photos={await getPhotos()}
        memberNames={Object.fromEntries(members.map(({ id, name }) => [id, name]))}
        myMemberId={members.find((member) => member.userId === user.id)?.id ?? null}
        canManage={hasRole(user, "family_manager")}
        timeZone={await householdTimeZone()}
      />
    </PageBody>
  );
}
