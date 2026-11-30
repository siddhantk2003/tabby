"use client";

import { useEffect } from "react";

/**
 * Safari on iPhone ignores `user-scalable=no` and still allows pinch zoom. Cancelling its
 * gesture events stops it (other browsers honour the viewport setting in app/layout.tsx).
 */
export function NoZoom() {
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault();
    const events = ["gesturestart", "gesturechange", "gestureend"];
    events.forEach((t) => document.addEventListener(t, stop, { passive: false }));
    return () => events.forEach((t) => document.removeEventListener(t, stop));
  }, []);
  return null;
}
