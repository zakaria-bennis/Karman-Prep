"use client";

import { Sun, Moon } from "lucide-react";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "@/components/shared/ThemeProvider";
import { SITE_PAGES } from "@/components/site/routes";

export function ThemeToggle({ floating = false }: { floating?: boolean }) {
  const pathname = usePathname();
  const { toggleMode, saving } = useTheme();
  const [ready, setReady] = useState(false);
  // Server-rendered buttons must not accept clicks before React attaches the handler.
  // This waits for this control to hydrate, independently of Clerk loading.
  useEffect(() => setReady(true), []);
  // Shells and the marketing pages provide an in-flow control, clear of content.
  const portalHasThemeControl =
    [
      "/dashboard/student",
      "/dashboard/parent",
      "/tutor",
      "/admin",
      "/school",
      "/learn",
      "/dev/shell",
      "/dev/tutor-tour",
      // the quiz sample page is the portal's quiz, which has its own switch in More; the floating one
      // sat on the cross-out button (QA, 2026-12-10)
      "/dev/exam-panes",
    ].some((prefix) => pathname === prefix || pathname?.startsWith(prefix + "/")) ||
    // the marketing pages draw their own light and dark switch in their header
    [...SITE_PAGES, "/onboarding"].includes((pathname ?? "") as (typeof SITE_PAGES)[number]);
  // signing up, joining and paying show no light and dark button at all (founder, 2026-11-25)
  // billing, the call form and the private package choice pass noTheme too
  const inAFlow = [
    "/onboarding",
    "/auth",
    "/join",
    "/tutors",
    "/reserve",
    "/checkout",
    "/billing",
    "/call",
    "/private-tutoring/start",
  ].some((prefix) => pathname === prefix || pathname?.startsWith(prefix + "/"));
  if (floating && (portalHasThemeControl || inAFlow)) return null;
  return (
    <button
      type="button"
      onClick={toggleMode}
      disabled={!ready || saving}
      aria-label="Toggle light and dark mode"
      // a full-screen page that covers it (the two 404 pages) hides it by this mark, keyboard included
      data-floating-mode={floating || undefined}
      title="Toggle light and dark mode"
      className={
        floating
          ? "fixed right-3 top-[4.75rem] z-50 inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-bronze bg-surface px-3 text-ivory shadow-lg transition-colors hover:bg-surface-raised active:bg-surface-raised disabled:opacity-60 sm:right-5 sm:top-20"
          : "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-ivory transition-colors hover:bg-surface-raised active:bg-surface-raised disabled:opacity-60"
      }
    >
      <Sun className="hidden h-5 w-5 dark:block" aria-hidden="true" />
      <Moon className="h-5 w-5 dark:hidden" aria-hidden="true" />
      {floating && (
        <>
          <span className="hidden text-xs font-semibold dark:sm:inline">Light</span>
          <span className="hidden text-xs font-semibold dark:hidden sm:inline">Dark</span>
        </>
      )}
    </button>
  );
}
