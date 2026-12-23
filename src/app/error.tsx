"use client";

// An error on any page, below the root layout: the same screen as a missing page (components/lost), with
// the error's words. An error that only means the page is older than the server
// (a deploy while it was open) reloads the page once instead, showing the plain night meanwhile
// (lib/deploy/useSkewReload.ts). With no connection it says that instead, and loads the page again by
// itself the moment the connection is back (lib/connection/online.ts).
import { useEffect, useRef } from "react";
import { Night } from "@/components/lost/Adrift";
import LateAdrift from "@/components/lost/LateAdrift";
import { useOnline } from "@/lib/connection/online";
import { useSkewReload } from "@/lib/deploy/useSkewReload";

const OFFLINE_TITLE = "You're offline.";
const OFFLINE_TEXT = "This page will load on its own when you're back.";
const HOME = "Go to the home page";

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

  if (reloading) return <Night />;
  return (
    <LateAdrift
      alert
      title={online ? "Something went wrong on our side." : OFFLINE_TITLE}
      text={online ? "The page didn't load. Try again, or come back in a minute." : OFFLINE_TEXT}
      home={online ? HOME : undefined}
    >
      <button type="button" className="sp-go" onClick={() => retry()}>
        Try again
      </button>
      {/* with no connection this would only fail too, so it waits */}
      {online && (
        <a href="/" className="sp-go">
          {HOME}
        </a>
      )}
    </LateAdrift>
  );
}
