import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { createClient } from "@/lib/supabase/server";
import { joinGroup } from "@/app/(app)/groups/actions";

export default async function JoinPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { code } = await params;
  const { error } = await searchParams;

  const supabase = await createClient();
  const { data } = await supabase.rpc("preview_invite", { p_code: code });
  const invite = data?.[0];

  if (invite?.already_member) redirect(`/groups/${invite.group_id}`);

  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-sm text-center">
        <Logo size="lg" className="mb-10 justify-center" />
        {invite ? (
          <>
            <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-surface text-4xl">
              {invite.icon}
            </span>
            <p className="mt-6 text-sm text-muted">You&apos;re invited to</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">{invite.name}</h1>
            <p className="mt-1 text-sm text-muted">
              {invite.member_count} {invite.member_count === 1 ? "friend" : "friends"} already in
            </p>
            {error && (
              <p role="alert" className="mt-4 text-sm text-negative">
                Couldn&apos;t join. Try again.
              </p>
            )}
            <form action={joinGroup.bind(null, code)} className="mt-8">
              <button className="w-full rounded-xl bg-accent px-4 py-3 font-semibold text-accent-fg">
                Join group
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold tracking-tight">This invite doesn&apos;t work</h1>
            <p className="mt-2 text-muted">
              The link may be wrong or was replaced. Ask your friend for a fresh one.
            </p>
          </>
        )}
        <Link href="/" className="mt-6 inline-block text-sm text-muted hover:text-fg">
          Go to splityy
        </Link>
      </div>
    </main>
  );
}
