"use client";

// For the error screens (app/error.tsx, app/global-error.tsx): true while the page reloads itself
// because the error only means its code is out of date (skew.ts), so the screen shows only its
// background and no words flash first. A reload that does not happen within RELOAD_SETTLE_MS (a leave
// prompt answered "stay") gives way to the screen's words, so it never stays an empty background.
import { useEffect, useState } from "react";
import { reportError } from "@/lib/observability/browser-errors";
import { RELOAD_SETTLE_MS, isSkewError, quizOnScreen, reloadPageOnce } from "./skew";

export function useSkewReload(error: Error & { digest?: string }, where: string): boolean {
  // read while rendering, before this screen takes the quiz's place on the page
  const [seen] = useState(() => ({
    skew: isSkewError(error, { cutOff: true }),
    quiz: typeof document !== "undefined" && quizOnScreen(document),
  }));
  const [reloading, setReloading] = useState(seen.skew && !seen.quiz);
  useEffect(() => {
    if (isSkewError(error, { cutOff: true }) && reloadPageOnce({ quizShown: seen.quiz })) {
      const timer = window.setTimeout(() => setReloading(false), RELOAD_SETTLE_MS);
      return () => window.clearTimeout(timer);
    }
    setReloading(false);
    // an error a screen caught never reaches the window, where the others are heard
    reportError(error);
    console.error(`[app] ${where} failed:`, error.digest ?? error.message);
  }, [error, seen.quiz, where]);
  return reloading;
}
