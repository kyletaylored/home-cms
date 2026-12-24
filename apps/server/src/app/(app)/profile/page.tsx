import { requireUser } from "@/lib/auth/session";
import { resolveAvatarSrc } from "@/lib/avatar";
import { PageHeader } from "@/components/page-header";
import { AvatarUpload } from "./avatar-upload";
import { ProfileForm } from "./profile-form";
import { GoogleCalendarLink } from "./google-calendar-link";

export default async function ProfilePage() {
  const user = await requireUser();

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <PageHeader title="Profile" className="mb-0" />

      <section>
        <h2 className="mb-3 text-base font-medium">Your information</h2>
        <div className="space-y-4">
          <AvatarUpload name={user.name} src={resolveAvatarSrc(user)} hasCustomPhoto={Boolean(user.avatarUrl)} />
          <ProfileForm
            initial={{ name: user.name, username: user.username, email: user.email ?? "" }}
          />
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-base font-medium">Google account</h2>
        <GoogleCalendarLink connected={Boolean(user.googleRefreshToken)} />
      </section>
    </div>
  );
}
