import { safeNext } from "@/lib/safe-next";
import { Logo } from "@/components/logo";
import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;

  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <Logo className="mb-10" />
        <h1 className="text-3xl font-bold tracking-tight">Split the bill.<br />Not the friendship.</h1>
        <p className="mt-2 mb-8 text-muted">Sign in to start a tab with your friends.</p>
        {error && (
          <p role="alert" className="mb-4 rounded-xl bg-surface p-3 text-sm text-negative">
            That sign-in link didn&apos;t work. Please try again.
          </p>
        )}
        <LoginForm next={safeNext(next)} />
      </div>
    </main>
  );
}
