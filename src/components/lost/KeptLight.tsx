"use client";

// The public site's light or dark switch is kept in this browser (SITE_KEY). SkyNote starts with the device's setting;
// this gives it the kept choice before it is first seen. An effect, not a script in the page: Next.js draws a missing
// page in the browser, where a script put in the page never runs.
import { useLayoutEffect, useRef } from "react";
import { SITE_KEY } from "@/lib/themes/portal-mode";

export default function KeptLight() {
  const here = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    let kept: string | null = null;
    try {
      kept = localStorage.getItem(SITE_KEY);
    } catch {
      // storage is blocked: the device decides
    }
    const screen = here.current?.parentElement;
    if (screen && (kept === "dark" || kept === "light")) screen.dataset.tone = kept;
  }, []);
  return <span ref={here} hidden />;
}
