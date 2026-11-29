"use client";

// Start a Private session on Zoom: the session's own meeting, a new one made with Connect Zoom, or
// the tutor's personal link (status-actions.ts, actionStartLink). The window opens at the press so
// browsers don't block it, then goes to the meeting.
import { useState } from "react";
import { actionStartLink } from "./status-actions";
import t from "./tutor.module.css";

export function StartZoom({ bookingId }: { bookingId: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        className={`${t.go} ${t.join}`}
        onClick={async () => {
          const win = window.open("", "_blank");
          const r = await actionStartLink({ bookingId });
          if (r.ok && win) win.location.href = r.value;
          else {
            win?.close();
            setMsg(r.ok ? null : r.error);
          }
        }}
      >
        Start on Zoom
      </button>
      {msg && (
        <span className={t.err} role="status">
          {msg}
        </span>
      )}
    </>
  );
}
