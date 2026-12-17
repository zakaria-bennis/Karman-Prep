"use client";

// An error on any page, below the root layout: the same words as the last-resort screen
// (global-error.tsx), but inside the site, so its fonts and colors still apply. The colors are the
// page's own --background and --foreground (globals.css), which follow the light or dark choice:
// dark on the signed-in screens unless the student chose light (lib/themes/portal-mode.ts), the
// device's setting on the public site. An error that only means the page is older than the server
// (a deploy while it was open) reloads the page once instead, showing the plain background meanwhile
// (lib/deploy/useSkewReload.ts). With no connection it says that instead, and loads the page again by
// itself the moment the connection is back (lib/connection/online.ts).
import { useEffect, useRef } from "react";
import { KarmanLogo } from "@/components/shared/KarmanLogo";
import { useOnline } from "@/lib/connection/online";
import { useSkewReload } from "@/lib/deploy/useSkewReload";

const OFFLINE_TITLE = "You're offline.";
const OFFLINE_TEXT = "This page will load on its own when you're back.";

const CSS = `
/* the floating light and dark switch sits under this full-screen page: hide it, so Tab cannot reach it */
[data-floating-mode]{display:none!important}
.kp-error{position:fixed;inset:0;z-index:70;overflow-y:auto;display:grid;place-items:center;padding:24px;background:var(--background);color:var(--foreground);font:17px/1.55 var(--font-plex-sans),system-ui,sans-serif}
.kp-error main{width:min(100%,560px);display:grid;gap:22px;justify-items:start}
.kp-error h1{margin:0;font:500 clamp(34px,6vw,56px)/1.05 var(--font-plex-serif),Georgia,serif;letter-spacing:-0.01em;text-wrap:balance}
.kp-error p{margin:0}
.kp-error .mark{height:38px}
.kp-error .sub{color:color-mix(in srgb,var(--foreground) 72%,transparent);text-wrap:pretty}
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
  const reloading = useSkewReload(error, "page");
  const online = useOnline();
  const wasOffline = useRef(false);
  useEffect(() => {
    if (!online) wasOffline.current = true;
    else if (wasOffline.current) {
      wasOffline.current = false;
      retry();
    }
  }, [online, retry]);

  return (
    <div className="kp-error" role={reloading ? undefined : "alert"}>
      <style>{CSS}</style>
      {!reloading && (
        <main>
          <KarmanLogo tone="app" className="mark" />
          <h1>{online ? "Something went wrong on our side." : OFFLINE_TITLE}</h1>
          <p className="sub">
            {online ? "The page didn't load. Try again, or come back in a minute." : OFFLINE_TEXT}
          </p>
          <div className="row">
            <button type="button" className="pill" onClick={() => retry()}>
              Try again
            </button>
            {/* a plain link: a full page load, in case the page's own code is what failed.
                With no connection it would only fail too, so it waits. */}
            {online && (
              <a href="/" className="pill">
                Go to the home page
              </a>
            )}
          </div>
        </main>
      )}
    </div>
  );
}
