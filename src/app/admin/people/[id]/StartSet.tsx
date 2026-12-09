"use client";

// Set the guarantee's start when the student has none live (after a void, or a report with no total):
// one of the student's own finished placement exams or reports, with a reason. The server checks the
// admin and logs it (start-actions.ts).
import { useState } from "react";
import { Toast, useAction } from "../../_portal/client";
import ui from "../../_portal/admin.module.css";
import { actionSetStart } from "../start-actions";

export function StartSet({
  who,
  choices,
}: {
  /** The student's account, or the seat for a student who exists only as a seat. */
  who: { clerkId: string } | { seatId: string };
  choices: Array<{ source: "placement" | "report"; id: string; score: number; at: string }>;
}) {
  const { run, pending, said } = useAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pick, setPick] = useState("");
  const chosen = choices.find((c) => c.id === pick);
  if (!choices.length) return null;
  return (
    <div className={ui.stack}>
      <div className={ui.actions}>
        <button
          type="button"
          className={ui.btn}
          data-kind="small"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          Set start
        </button>
      </div>
      {open && (
        <form
          className={ui.stack}
          onSubmit={(e) => {
            e.preventDefault();
            if (!chosen) return;
            run(
              () =>
                actionSetStart({
                  who,
                  reason,
                  from: { source: chosen.source, sourceId: chosen.id },
                  shownScore: chosen.score,
                }),
              (r) => {
                if (r.ok) {
                  setOpen(false);
                  setReason("");
                  setPick("");
                }
              }
            );
          }}
        >
          <label className={ui.field}>
            <span>From</span>
            <select
              className={ui.select}
              value={pick}
              onChange={(e) => setPick(e.target.value)}
              required
            >
              <option value="">Choose an exam or report</option>
              {choices.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.source === "placement" ? "Placement exam" : "Score report"} {c.score},{" "}
                  {c.at.slice(0, 10)}
                </option>
              ))}
            </select>
          </label>
          <label className={ui.field}>
            <span>Why (kept in the start&apos;s log)</span>
            <input
              className={ui.input}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="The report was checked by hand"
              minLength={10}
              maxLength={500}
              required
            />
          </label>
          <button className={ui.btn} data-kind="main" disabled={pending || !chosen}>
            {pending ? "Saving" : "Set start"}
          </button>
        </form>
      )}
      <Toast said={said} />
    </div>
  );
}
