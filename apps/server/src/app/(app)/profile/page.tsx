import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { resolveAvatarSrc } from "@/lib/avatar";
import { db } from "@/lib/db/client";
import { familyMembers } from "@/lib/db/schema";
import { getNotificationChoices } from "@/lib/notifications/preferences";
import { PageHeader } from "@/components/page-header";
import { AvatarUpload } from "./avatar-upload";
import { ProfileForm } from "./profile-form";
import { GoogleCalendarLink } from "./google-calendar-link";
import { NotificationChoices } from "./notification-choices";
import { PageBody } from "@/components/page-body";

export default async function ProfilePage() {
  const user = await requireUser();
  const member = await db.query.familyMembers.findFirst({ where: eq(familyMembers.userId, user.id) });
  const notificationChoices = member ? await getNotificationChoices(member.id, user) : [];

  return (
    <PageBody width="form" className="space-y-8">
      <PageHeader title="Profile" parent={{ href: "/dashboard", label: "Home" }} />

      <section>
        <h2 className="mb-3 text-xl font-bold">Your information</h2>
        <div className="space-y-4">
          <AvatarUpload name={user.name} src={resolveAvatarSrc(user)} hasCustomPhoto={Boolean(user.avatarUrl)} />
          <ProfileForm
            initial={{ name: user.name, username: user.username, email: user.email ?? "" }}
          />
        </div>
      </section>

      {notificationChoices.length > 0 && (
        <section id="notifications" className="scroll-mt-20">
          <h2 className="mb-3 text-xl font-bold">Notifications</h2>
          <NotificationChoices initial={notificationChoices} />
        </section>
      )}

      <section>
        <h2 className="mb-3 text-xl font-bold">Google account</h2>
        <GoogleCalendarLink connected={Boolean(user.googleRefreshToken)} />
      </section>
    </PageBody>
  );
}
