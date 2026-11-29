import { LogoMark } from "@/components/logo";

/**
 * Shown in the content area while the next page loads (the sidebar / tab bar stay put).
 * Appears only after a short delay so quick navigations don't flash it.
 */
export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="tabby-loading grid min-h-[50dvh] place-items-center">
      <div className="flex flex-col items-center gap-3">
        <span className="tabby-loading-coin grid size-14 place-items-center rounded-[16px] bg-[var(--color-logo-tile)]">
          <LogoMark variant="small" className="size-12" />
        </span>
        <span className="text-xs text-muted">Loading…</span>
      </div>
    </div>
  );
}
