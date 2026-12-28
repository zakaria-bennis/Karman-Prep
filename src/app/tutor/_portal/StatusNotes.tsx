"use client";

// The session's transcript, under its status: the one the status was written from, word for word with
// who said what, and a way to fetch it now from the tutor's own Zoom or Fireflies once connected. There
// is nothing to paste or upload (founder, 2026-12-23: tutors only teach and set homework); with no
// transcript the status is written from the student's record, and nothing shows here. Students and
// parents never see it.
import { useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { glass } from "@/components/portal-kit/kit";
import kit from "@/components/portal-kit/kit.module.css";
import type { StatusDraft } from "@/lib/tutor-portal/status-server";
import { actionFetchTranscript } from "./status-actions";
import s from "./student.module.css";
import t from "./tutor.module.css";

const NAME = { zoom: "Zoom", fireflies: "Fireflies" } as const;
type From = keyof typeof NAME;
/** How writing it again ended; "left": the tutor typed or sent meanwhile, so their words stand. */
export type Rewrite = "written" | "failed" | "left";

export function StatusNotes({
  draft,
  readOnly,
  onSaved,
}: {
  draft: Pick<StatusDraft, "bookingId" | "notes" | "zoom" | "fireflies">;
  readOnly: boolean;
  onSaved: () => Promise<Rewrite>;
}) {
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ tone: "done" | "problem"; text: string } | null>(null);
  const fetchFrom = async (from: From) => {
    setBusy(true);
    setSaid(null);
    const r = await actionFetchTranscript({ bookingId: draft.bookingId, from }).catch(() => ({
      ok: false as const,
      error: "That didn't work. Check the connection and try again.",
    }));
    if (!r.ok) {
      setBusy(false);
      return setSaid({ tone: "problem", text: r.error });
    }
    setSaid({ tone: "done", text: "Writing the status from this." });
    const end = await onSaved();
    setBusy(false);
    if (end === "written") setSaid({ tone: "done", text: "The status is written from this now." });
    else if (end === "failed")
      setSaid({ tone: "problem", text: "The status wasn't written again. Try again." });
    else setSaid({ tone: "done", text: "Your own words are kept." });
  };
  const notes = draft.notes;
  const ways = (["zoom", "fireflies"] as const).filter((from) => draft[from]);
  if (!notes && ways.length === 0) return null;

  return (
    <section className={`${glass} ${s.panel}`} aria-labelledby="snotes">
      <header>
        <h2 id="snotes">Session transcript</h2>
      </header>
      {notes && (
        <details className={t.transcript}>
          <summary>
            {notes.source in NAME && `From ${NAME[notes.source as From]}: `}
            {notes.lines} {notes.lines === 1 ? "line" : "lines"}
            {notes.speakers.length > 0 && `, ${notes.speakers.join(" and ")}`}
          </summary>
          <pre>{notes.body}</pre>
        </details>
      )}
      {said && <Say tone={said.tone}>{said.text}</Say>}
      {ways.length > 0 && (
        <div className={s.go}>
          {ways.map((from) => (
            <button
              key={from}
              type="button"
              className={kit.quiet}
              disabled={readOnly || busy}
              onClick={() => void fetchFrom(from)}
            >
              Get it from {NAME[from]}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
