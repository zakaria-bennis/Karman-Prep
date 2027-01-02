"use client";

// A student's homework from their tutors: what is open first, then what is done (a skill set ticks
// itself off once the student finishes it). Open work this tutor set can be taken back.
import { useState } from "react";
import { Meter, Pill } from "@/components/portal-kit/kit";
import type { HomeworkRow } from "@/lib/tutor-portal/types";
import { actionCancelHomework } from "./actions";
import { say, toNewRows } from "./keptFocus";
import { dayIn } from "./tutorData";
import s from "./student.module.css";
import t from "./tutor.module.css";

const ORDER = { late: 0, open: 1, done: 2 } as const;
/** Done work past this many is folded away. */
const SHOW = 6;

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
  const [all, setAll] = useState(false);
  const done = rows.filter((r) => r.state === "done").length;
  const sorted = [...rows].sort((a, b) => ORDER[a.state] - ORDER[b.state]);
  const shown = all ? sorted : sorted.slice(0, Math.max(SHOW, rows.length - done));
  return (
    <>
      <div className={s.share}>
        <Meter value={done / rows.length} label={`${done} of ${rows.length} done`} />
        <b>
          {done} of {rows.length} done
        </b>
      </div>
      <ul className={s.work}>
        {shown.map((r) => (
          <li key={r.id}>
            <span>
              <b>{r.title}</b>
              <small>
                {r.state === "done" && r.doneAt
                  ? `Done ${dayIn(r.doneAt)}`
                  : r.dueOn
                    ? `Due ${dayIn(`${r.dueOn}T12:00:00`)}`
                    : "No due date"}
              </small>
            </span>
            {r.state === "late" && <Pill tone="bad">Late</Pill>}
            {r.state === "done" && (
              <svg className={s.check} viewBox="0 0 24 24" width="22" height="22" aria-label="Done">
                <path d="M5.500 12.500l4.500 4.500 8.500-10" />
              </svg>
            )}
            {r.mine && r.state !== "done" && !readOnly && (
              <button
                type="button"
                className={t.x}
                aria-label={`Take back ${r.title}`}
                data-now
                title="Take back"
                disabled={busy === r.id}
                onClick={async () => {
                  setBusy(r.id);
                  setError(null);
                  const res = await actionCancelHomework({ id: r.id }).catch(() => null);
                  setBusy(null);
                  if (!res?.ok) return setError(res?.error ?? "It wasn't taken back. Try again.");
                  onChanged();
                  say(`${r.title} taken back.`);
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
          </li>
        ))}
      </ul>
      {shown.length < rows.length && (
        <button type="button" className={s.more} onClick={(e) => (toNewRows(e), setAll(true))}>
          Show all {rows.length}
        </button>
      )}
      {error && (
        <p className={s.problem} role="alert">
          {error}
        </p>
      )}
    </>
  );
}
