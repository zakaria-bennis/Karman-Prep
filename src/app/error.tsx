"use client";

// An error on any page, below the root layout: the same words as the last-resort screen
// (global-error.tsx), but inside the site, so its fonts and its light or dark palette still apply (dark
// on the signed-in screens unless the student chose light: lib/themes/portal-mode.ts). An error that
// only means the page is older than the server (a deploy while it was open) reloads the page once
// instead (lib/deploy/skew.ts), showing the plain background meanwhile.
import { useEffect, useState } from "react";
import { isSkewError, reloadPageOnce } from "@/lib/deploy/skew";

const CSS = `
.kp-error{position:fixed;inset:0;z-index:70;overflow-y:auto;display:grid;place-items:center;padding:24px;background:var(--bg-night,#0e0d0c);color:var(--text-primary,#f1ede4);font:17px/1.55 var(--font-plex-sans),system-ui,sans-serif}
.kp-error main{width:min(100%,560px);display:grid;gap:22px;justify-items:start}
.kp-error h1{margin:0;font:500 clamp(34px,6vw,56px)/1.05 var(--font-plex-serif),Georgia,serif;letter-spacing:-0.01em;text-wrap:balance}
.kp-error p{margin:0}
.kp-error .mark{font-weight:600;letter-spacing:-0.01em}
.kp-error .sub{color:var(--text-muted,#b6b0a4);text-wrap:pretty}
.kp-error .row{display:flex;flex-wrap:wrap;gap:12px}
.kp-error .pill{display:inline-flex;align-items:center;min-height:52px;padding:0 22px;border-radius:999px;border:1.5px solid currentColor;background:transparent;color:inherit;font:600 17px/1 var(--font-plex-sans),system-ui,sans-serif;text-decoration:none;cursor:pointer}
.kp-error .pill:focus-visible{outline:3px solid currentColor;outline-offset:3px}
`;

export default function AppError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  // an out-of-date page shows only the background while it reloads, so no words flash first
  const [reloading, setReloading] = useState(() => isSkewError(error));
  useEffect(() => {
    if (isSkewError(error) && reloadPageOnce()) return;
    setReloading(false);
    console.error("[app] page failed:", error.digest ?? error.message);
  }, [error]);

  return (
    <div className="kp-error" role={reloading ? undefined : "alert"}>
      <style>{CSS}</style>
      {!reloading && (
        <main>
          <p className="mark">Karman</p>
          <h1>Something went wrong on our side.</h1>
          <p className="sub">The page didn&apos;t load. Try again, or come back in a minute.</p>
          <div className="row">
            <button type="button" className="pill" onClick={() => retry()}>
              Try again
            </button>
            {/* a plain link: a full page load, in case the page's own code is what failed */}
            <a href="/" className="pill">
              Go to the home page
            </a>
          </div>
        </main>
      )}
    </div>
  );
}
