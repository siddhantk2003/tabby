"use client";

import { useId } from "react";
import { logoSvg, type LogoVariant } from "@/lib/logo-svg";

/** Just the split rupee coin. Each instance gets its own SVG ids (several can be on a page). */
export function LogoMark({ variant = "lockup", className = "" }: { variant?: LogoVariant; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 [&>svg]:block [&>svg]:size-full ${className}`}
      // Our own static SVG (lib/logo-svg.ts), no user input.
      dangerouslySetInnerHTML={{ __html: logoSvg(variant, `logo-${id}`) }}
    />
  );
}

/** Coin on its tile + "splityy" wordmark (Fredoka SemiBold), as in the logo design. */
export function Logo({ className = "", size = "md" }: { className?: string; size?: "md" | "lg" }) {
  const lg = size === "lg";
  return (
    <div className={`flex items-center gap-2.5 ${className}`} aria-label="splityy" role="img">
      <span
        className={`grid place-items-center bg-[var(--color-logo-tile)] ${lg ? "size-12 rounded-[14px]" : "size-9 rounded-[10px]"}`}
      >
        <LogoMark variant={lg ? "lockup" : "small"} className={lg ? "size-10" : "size-[30px]"} />
      </span>
      <span
        className={`font-display leading-none font-semibold tracking-[-0.02em] ${lg ? "text-4xl" : "text-[26px]"}`}
      >
        splityy
      </span>
    </div>
  );
}
