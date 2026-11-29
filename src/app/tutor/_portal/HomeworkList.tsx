"use client";

// A student's homework from their tutors: each piece, when it is due, and whether it is done (a
// skill set ticks itself off once the student finishes it). Open work this tutor set can be taken
// back.
import { useState } from "react";
import type { HomeworkRow } from "@/lib/tutor-portal/types";
import { tick } from "@/app/dashboard/student/_portal/sound";
import { actionCancelHomework } from "./actions";
import { dayIn } from "./tutorData";
import t from "./tutor.module.css";

const STATE = { open: "Open", late: "Late", done: "Done" } as const;
const TONE = { open: undefined, late: "warn", done: "good" } as const;

export function HomeworkList({
  rows,
  readOnly,
  onChanged,
}: {
  rows: HomeworkRow[];
  readOnly: boolean;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const done = rows.filter((r) => r.state === "done").length;
  return (
    <>
      <div className={t.meter} role="img" aria-label={`${done} of ${rows.length} done`}>
        <i style={{ width: `${(done / rows.length) * 100}%` }} />
      </div>
      <ul className={t.rows}>
        {rows.map((r) => (
          <li key={r.id} className={t.row} style={{ minHeight: 48 }}>
            <span className={t.rowText}>
              <b>{r.title}</b>
              <span>
                {r.state === "done" && r.doneAt
                  ? `Done ${dayIn(r.doneAt)}`
                  : r.dueOn
                    ? `Due ${dayIn(`${r.dueOn}T12:00:00`)}`
                    : "No due date"}
              </span>
            </span>
            <span className={t.rowEnd}>
              <span className={t.tag} data-tone={TONE[r.state]}>
                {STATE[r.state]}
              </span>
              {r.mine && r.state !== "done" && !readOnly && (
                <button
                  type="button"
                  className={t.x}
                  aria-label={`Take back ${r.title}`}
                  title="Take back"
                  disabled={busy === r.id}
                  onClick={async () => {
                    setBusy(r.id);
                    setError(null);
                    const res = await actionCancelHomework({ id: r.id });
                    setBusy(null);
                    if (res.ok) {
                      tick();
                      onChanged();
                    } else setError(res.error);
                  }}
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                    <path
                      d="M6 6l12 12M18 6L6 18"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {error && (
        <p className={t.error} role="alert">
          {error}
        </p>
      )}
    </>
  );
}
