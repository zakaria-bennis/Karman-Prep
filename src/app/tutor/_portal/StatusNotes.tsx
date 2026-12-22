"use client";

// A session's notes, under its status: one box to drop Zoom's transcript file (.vtt) or any
// notetaker's in, or to paste into; kept word for word with who said what, and the status is written
// again from it. Fetched on its own from the tutor's Zoom once connected. Students and parents never
// see it.
import { useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { glass } from "@/components/portal-kit/kit";
import kit from "@/components/portal-kit/kit.module.css";
import type { StatusDraft } from "@/lib/tutor-portal/status-server";
import { actionFetchTranscript, actionSaveTranscript } from "./status-actions";
import st from "./statuses.module.css";
import s from "./student.module.css";
import t from "./tutor.module.css";

const SOURCE: Record<string, string> = {
  zoom: "Zoom",
  fireflies: "Fireflies",
  upload: "your file",
  paste: "your notes",
};
const ENOUGH = 20;
const BIGGEST = 400_000;

export function StatusNotes({
  draft,
  readOnly,
  onSaved,
}: {
  draft: Pick<StatusDraft, "bookingId" | "notes" | "zoom" | "fireflies">;
  readOnly: boolean;
  onSaved: () => void;
}) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [said, setSaid] = useState<{ tone: "done" | "problem"; text: string } | null>(null);
  const off = readOnly || busy;
  const run = async (work: () => Promise<{ ok: true } | { ok: false; error: string }>) => {
    setBusy(true);
    setSaid(null);
    const r = await work().catch(() => ({
      ok: false as const,
      error: "That didn't work. Check the connection and try again.",
    }));
    setBusy(false);
    if (!r.ok) return setSaid({ tone: "problem", text: r.error });
    setBody("");
    setSaid({ tone: "done", text: "The status is written from these now." });
    onSaved();
  };
  const take = (file: File | undefined) => {
    if (!file || off) return;
    if (file.size > BIGGEST)
      return setSaid({ tone: "problem", text: "That file is too big. Paste the part you need." });
    void run(async () =>
      actionSaveTranscript({
        bookingId: draft.bookingId,
        body: await file.text(),
        source: "upload",
      })
    );
  };
  const notes = draft.notes;

  return (
    <section className={`${glass} ${s.panel}`} aria-labelledby="snotes">
      <header>
        <h2 id="snotes">Session notes</h2>
      </header>
      {notes && (
        <details className={t.transcript}>
          <summary>
            From {SOURCE[notes.source] ?? "your notes"}: {notes.lines}{" "}
            {notes.lines === 1 ? "line" : "lines"}
            {notes.speakers.length > 0 && `, ${notes.speakers.join(" and ")}`}
          </summary>
          <pre>{notes.body}</pre>
        </details>
      )}
      <div
        className={st.drop}
        data-over={over || undefined}
        onDragOver={(e) => {
          e.preventDefault();
          if (!off) setOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          take(e.dataTransfer.files[0]);
        }}
      >
        <textarea
          value={body}
          aria-label="Transcript or notes"
          onChange={(e) => setBody(e.target.value)}
          placeholder={
            notes
              ? "Paste or drop new notes to replace these."
              : "Paste notes, or drop a transcript."
          }
          disabled={off}
          rows={3}
        />
        {over && <b aria-hidden="true">Drop it here</b>}
      </div>
      {said && <Say tone={said.tone}>{said.text}</Say>}
      <div className={s.go}>
        {body.trim().length >= ENOUGH && (
          <button
            type="button"
            className={kit.quiet}
            disabled={off}
            onClick={() =>
              void run(() =>
                actionSaveTranscript({ bookingId: draft.bookingId, body, source: "paste" })
              )
            }
          >
            Write from these
          </button>
        )}
        <label className={kit.quiet} aria-disabled={off || undefined}>
          Upload a file
          <input
            type="file"
            accept=".vtt,.txt,.srt,.md,text/plain,text/vtt"
            className={st.file}
            disabled={off}
            onChange={(e) => {
              take(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {(["zoom", "fireflies"] as const)
          .filter((from) => draft[from])
          .map((from) => (
            <button
              key={from}
              type="button"
              className={kit.quiet}
              disabled={off}
              onClick={() =>
                void run(() => actionFetchTranscript({ bookingId: draft.bookingId, from }))
              }
            >
              Get it from {SOURCE[from]}
            </button>
          ))}
      </div>
    </section>
  );
}
