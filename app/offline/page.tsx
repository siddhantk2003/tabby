import Link from "next/link";
import { WifiOff } from "lucide-react";
import { Logo } from "@/components/logo";

export const metadata = { title: "Offline · splityy" };

/** Shown when you're offline and open a page this phone hasn't saved yet. */
export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-sm text-center">
        <Logo size="lg" className="mb-10 justify-center" />
        <WifiOff className="mx-auto size-10 text-muted" />
        <h1 className="mt-4 text-2xl font-bold tracking-tight">You&apos;re offline</h1>
        <p className="mt-2 text-muted">
          This page isn&apos;t saved on this phone yet. Pages you&apos;ve opened before still work, and you can add
          expenses: they&apos;ll sync when you&apos;re back online.
        </p>
        <Link href="/" className="mt-6 inline-block rounded-xl bg-accent px-4 py-2.5 font-semibold text-accent-fg">
          Go to Overview
        </Link>
      </div>
    </main>
  );
}
