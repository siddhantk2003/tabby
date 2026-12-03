import Link from "next/link";
import { Logo } from "@/components/logo";

/** Shared layout for the public privacy policy and terms pages. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <Link href="/" aria-label="splityy home">
        <Logo />
      </Link>
      <h1 className="mt-10 text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-muted">Last updated {updated}</p>
      <div className="mt-8 space-y-6 leading-relaxed text-fg/90 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-fg [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">
        {children}
      </div>
      <p className="mt-12 text-sm text-muted">
        <Link href="/privacy" className="hover:text-fg">Privacy</Link> ·{" "}
        <Link href="/terms" className="hover:text-fg">Terms</Link>
      </p>
    </main>
  );
}
