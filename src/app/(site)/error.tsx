"use client";

// A marketing page that failed to draw (components/site/FailedPage.tsx). Next.js sends this file with every page of the
// site, and the screen is a whole page of its own: its frame, its footer and all of the site's words. So it is fetched
// only when a page has failed (2026-12-31). If that fails too, the app's own error screen (app/error.tsx) shows.
import dynamic from "next/dynamic";
import { useEffect } from "react";

const FailedPage = dynamic(() => import("@/components/site/FailedPage"));

export default function SiteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[site] page failed:", error.digest ?? error.message);
    // A screen that catches an error keeps it from the window, where errors are listened for. This hands it on, the
    // way the browser does for one nobody caught. One made by the server (it has a digest) was reported there.
    if (!error.digest) window.reportError?.(error);
  }, [error]);
  return <FailedPage reset={reset} />;
}
