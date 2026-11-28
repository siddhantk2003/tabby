import { requireProfile } from "@/lib/auth";
import { ProfileForm } from "./profile-form";

export default async function ProfilePage() {
  const { user, profile } = await requireProfile();
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-3xl font-bold tracking-tight">Profile</h1>
      <p className="mt-1 mb-8 text-muted">How your friends see you, and how they pay you back.</p>
      <ProfileForm name={profile.name} upiId={profile.upi_id} email={user.email ?? ""} />
      <form action="/auth/signout" method="post" className="mt-10 text-center">
        <button className="text-sm text-muted hover:text-negative">Sign out</button>
      </form>
    </div>
  );
}
