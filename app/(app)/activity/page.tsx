import { ActivityFeed } from "@/components/activity-feed";
import { requireProfile } from "@/lib/auth";
import { listActivity } from "@/lib/data/activity";
import { LiveOverview } from "../live-overview";

export default async function ActivityPage() {
  const [{ user }, items] = await Promise.all([requireProfile(), listActivity({ limit: 100 })]);
  return (
    <div className="mx-auto max-w-2xl">
      <LiveOverview />
      <h1 className="text-3xl font-bold tracking-tight">Activity</h1>
      <p className="mt-1 mb-6 text-muted">Everything that happened across your groups.</p>
      <section className="rounded-card bg-surface px-4">
        <ActivityFeed items={items} me={user.id} />
      </section>
    </div>
  );
}
