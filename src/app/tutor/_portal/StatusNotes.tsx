"use client";

// The session's transcript, under its status: the one the status was written from, word for word with
// who said what, and a way to fetch it now from the tutor's own Zoom or Fireflies once connected. It
// says when Zoom has none yet, and when the AI could not write from the one there is, with a way to try
// again. There is nothing to paste or upload (founder, 2026-12-23: tutors only teach and set homework);
// with neither connected the status is written from the student's record, and nothing shows here.
// Students and parents never see it.
import { useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { glass } from "@/components/portal-kit/kit";
import kit from "@/components/portal-kit/kit.module.css";
import type { StatusDraft } from "@/lib/tutor-portal/status-server";
import { askTranscript } from "./askStatus";
import s from "./student.module.css";
import t from "./tutor.module.css";

const NAME = { zoom: "Zoom", fireflies: "Fireflies" } as const;
type From = keyof typeof NAME;

/** What came of writing the status again. "kept": the tutor changed or sent it meanwhile. */
export type Rewritten = "written" | "kept" | "failed";
const REWRITTEN: Record<Rewritten, { tone: "done" | "problem"; text: string }> = {
  written: { tone: "done", text: "The status is written from this now." },
  kept: { tone: "done", text: "The transcript is here. Your status stays as it is." },
  failed: {
    tone: "problem",
    text: "The transcript is here, but the status wasn't written from it.",
  },
};
const UNREAD = {
  tone: "problem",
  text: "The transcript is saved. Open this page again to see it.",
} as const;
/** After this Zoom is not expected to send one any more. */
const LATE_MS = 6 * 3_600_000;

export function StatusNotes({
  draft,
  readOnly,
  onSaved,
}: {
  draft: Pick<
    StatusDraft,
    "bookingId" | "first" | "notes" | "zoom" | "fireflies" | "polished" | "edited" | "ended"
  >;
  readOnly: boolean;
  /** `fresh`: writes the status again from the transcript. `keep`: leaves the tutor's words. */
  onSaved: (how: "fresh" | "keep") => Promise<Rewritten>;
}) {
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ tone: "done" | "problem"; text: string } | null>(null);
  const rewrite = async () => {
    setBusy(true);
    setSaid({ tone: "done", text: "Writing the status from it. This can take a minute." });
    const came = await onSaved("fresh");
    setBusy(false);
    setSaid(REWRITTEN[came]);
  };
  const fetchFrom = async (from: From) => {
    setBusy(true);
    setSaid(null);
    const r = await askTranscript({ bookingId: draft.bookingId, from }).catch(() => ({
      ok: false as const,
      error: "That didn't work. Check the connection and try again.",
    }));
    if (!r.ok) {
      setBusy(false);
      return setSaid({ tone: "problem", text: r.error });
    }
    if (!draft.edited) return rewrite();
    const came = await onSaved("keep");
    setBusy(false);
    setSaid(came === "kept" ? REWRITTEN.kept : UNREAD);
  };
  const notes = draft.notes;
  const unwritten = !!notes && !draft.polished && !draft.edited;
  const again = unwritten
    ? "Write it again"
    : notes && draft.edited
      ? "Replace my words with a new status"
      : null;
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
            {notes.speakers.length > 0 &&
              `, ${new Intl.ListFormat("en-US").format(notes.speakers)}`}
          </summary>
          <pre>{notes.body}</pre>
        </details>
      )}
      {!notes && draft.zoom && !said && (
        <p className={s.quiet}>
          {Date.now() - Date.parse(draft.ended) < LATE_MS
            ? `Zoom hasn't sent it yet. ${draft.edited ? "Your words stay when it comes." : "When it comes, the status is written again from it."}`
            : "Zoom has none for this session. It makes one only when the session is recorded to the cloud."}
        </p>
      )}
      {said ? (
        <Say tone={said.tone}>{said.text}</Say>
      ) : (
        unwritten && (
          <Say tone="problem">
            The AI couldn&apos;t write the status from this. For now it comes from {draft.first}
            &apos;s practice.
          </Say>
        )
      )}
      {(ways.length > 0 || again) && (
        <div className={s.go}>
          {again && (
            <button
              type="button"
              className={kit.quiet}
              disabled={readOnly || busy}
              onClick={() => void rewrite()}
            >
              {again}
            </button>
          )}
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
