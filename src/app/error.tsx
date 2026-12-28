"use client";

// An error on any page, below the root layout: words on the sky (components/lost/SkyNote.tsx), light or dark as
// the person chose. An error that only means the page is older than the server (a deploy while it was open)
// reloads the page once instead, showing the plain background meanwhile (lib/deploy/useSkewReload.ts). With no
// connection it says that instead, and loads the page again by itself the moment the connection is back
// (lib/connection/online.ts).
import { useEffect, useRef } from "react";
import { SkyNote } from "@/components/lost/SkyNote";
import { useOnline } from "@/lib/connection/online";
import { isSkewError } from "@/lib/deploy/skew";
import { useSkewReload } from "@/lib/deploy/useSkewReload";

const OFFLINE_TITLE = "You're offline.";
const OFFLINE_TEXT = "This page will load on its own when you're back.";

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

  if (reloading)
    return <div style={{ position: "fixed", inset: 0, background: "var(--background)" }} />;
  return (
    <SkyNote
      alert
      tone="app"
      title={online ? "Something went wrong on our side." : OFFLINE_TITLE}
      text={online ? "The page didn't load. Try again, or come back in a minute." : OFFLINE_TEXT}
    >
      {/* code that would not load is only asked for again by a page loaded again */}
      <button
        type="button"
        onClick={() => (isSkewError(error) ? window.location.reload() : retry())}
      >
        Try again
      </button>
      {/* with no connection the home page would only fail too, so it waits */}
      {online && <a href="/">Go to the home page</a>}
    </SkyNote>
  );
}
