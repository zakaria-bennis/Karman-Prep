"use client";

// Start a Private session on Zoom: the session's own meeting, a new one made with Connect Zoom, or
// the tutor's personal link (status-actions.ts, actionStartLink). The window opens at the press so
// browsers don't block it, then goes to the meeting.
import { useState } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { unmarkDone } from "./doneToday";
import { actionStartLink } from "./status-actions";
import t from "./tutor.module.css";

export function StartZoom({
  bookingId,
  quiet,
  label = "Start on Zoom",
  who,
  look,
  onStart,
}: {
  bookingId: string;
  quiet?: boolean;
  label?: string;
  /** Said to a screen reader after the label, where one page has several. */
  who?: string;
  /** Its class, where it is neither of the kit's two. */
  look?: string;
  onStart?: () => void;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={who && `${label}, ${who}`}
        className={look ?? (quiet ? kit.quiet : kit.go)}
        // one press, one tab: a second press while the link is fetched opens nothing more
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setMsg(null);
          const win = window.open("", "_blank");
          // a dropped connection must not leave an empty tab open
          const r = await actionStartLink({ bookingId }).catch(() => ({
            ok: false as const,
            error: "That didn't open. Check your connection and try again.",
          }));
          setBusy(false);
          // back in one they had ended: it stands again
          if (r.ok) {
            unmarkDone(`ended ${bookingId}`);
            onStart?.();
          }
          if (r.ok && win) win.location.href = r.value;
          // the browser blocked the new tab: open the meeting here instead of doing nothing
          else if (r.ok) window.location.assign(r.value);
          else {
            win?.close();
            setMsg(r.error);
          }
        }}
      >
        {label}
      </button>
      {msg && (
        <span className={t.err} role="status">
          {msg}
        </span>
      )}
    </>
  );
}
