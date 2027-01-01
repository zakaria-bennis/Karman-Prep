"use client";

// The personal Zoom link a tutor pastes once: Start for the tutor, Join for the student and parent, in all three
// portals. It sits in Zoom's own row of Connections, so Zoom is on the page once (2026-12-30).
import { useCallback, useEffect, useState } from "react";
import settings from "@/app/dashboard/student/_portal/settings.module.css";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import kit from "@/components/portal-kit/kit.module.css";
import { NOT_A_MEETING, zoomMeetingIn } from "@/lib/tutor-portal/zoom-link";
import { actionSaveZoomLink, actionTutorLinks } from "./settings-actions";
import { useTutor } from "./tutorData";
import s from "./connections.module.css";

export function ZoomLink() {
  const { readOnly, kind } = useTutor();
  const [kept, setKept] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ tone: "done" | "problem"; text: string } | null>(null);
  const [unread, setUnread] = useState(false);
  const load = useCallback(() => {
    setUnread(false);
    actionTutorLinks().then(
      (r) => {
        if (!r.ok) return setUnread(true);
        setKept(r.value.zoomLink ?? "");
        setLink(r.value.zoomLink ?? "");
      },
      () => setUnread(true)
    );
  }, []);
  useEffect(() => load(), [load]);

  const next = link.trim();
  const save = async () => {
    const meeting = zoomMeetingIn(next);
    if (next && !meeting) return setSaid({ tone: "problem", text: NOT_A_MEETING });
    setBusy(true);
    setSaid(null);
    const r = await actionSaveZoomLink({ link: meeting }).catch(() => ({
      ok: false as const,
      error: "That didn't save. Try again.",
    }));
    setBusy(false);
    if (!r.ok) return setSaid({ tone: "problem", text: r.error });
    setKept(meeting ?? "");
    setLink(meeting ?? "");
    const who = kind === "staff" ? "Students and parents join" : "Your students join";
    setSaid({ tone: "done", text: next ? `Saved. ${who} here.` : "Removed." });
  };

  return (
    <div className={s.link}>
      <form
        className={settings.inline}
        onSubmit={(e) => {
          e.preventDefault();
          if (kept !== null && next !== kept) void save();
        }}
      >
        <label className={settings.field}>
          <span>Your meeting link</span>
          <input
            value={link}
            onChange={(e) => (setLink(e.target.value), setSaid(null))}
            // a whole invitation is many lines, which a field runs together: its link is taken out first
            onPaste={(e) => {
              const found = zoomMeetingIn(e.clipboardData.getData("text"));
              if (!found || readOnly || kept === null) return;
              e.preventDefault();
              setLink(found);
              setSaid(null);
            }}
            placeholder="https://us02web.zoom.us/j/..."
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            readOnly={readOnly || kept === null}
          />
        </label>
        {unread ? (
          <button type="button" className={kit.quiet} onClick={load}>
            Try again
          </button>
        ) : (
          <button
            type="submit"
            className={kit.quiet}
            aria-label="Save your meeting link"
            disabled={readOnly || busy || kept === null || next === kept}
          >
            Save
          </button>
        )}
      </form>
      {unread && <Say tone="problem">Your link didn&rsquo;t load. Check the connection.</Say>}
      {said && <Say tone={said.tone}>{said.text}</Say>}
    </div>
  );
}
