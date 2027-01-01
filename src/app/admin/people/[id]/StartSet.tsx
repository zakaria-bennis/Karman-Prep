"use client";

// Set the guarantee's start when the student has none live (after a void, or a report with no total):
// one of the student's own finished placement exams or reports, or, when there is nothing to choose
// from or as the last choice, a score the admin types after reading the report by eye. With a reason;
// the server checks the admin and logs it (start-actions.ts).
import { useState } from "react";
import { Toast, useAction } from "../../_portal/client";
import ui from "../../_portal/admin.module.css";
import { day } from "../../_portal/ui";
import { actionSetStart } from "../start-actions";
import { LongLine } from "../../_portal/long";

const TYPED = "typed";

export function StartSet({
  who,
  choices,
  open: always = false,
}: {
  /** The student's account, or the seat for a student who exists only as a seat. */
  who: { clerkId: string } | { seatId: string };
  choices: Array<{ source: "placement" | "report"; id: string; score: number; at: string }>;
  /** In a row that is open already (Today): the form is there at once, with no button before it. */
  open?: boolean;
}) {
  const { run, pending, said } = useAction();
  const [open, setOpen] = useState(always);
  const [reason, setReason] = useState("");
  // nothing to choose from: the typed score is the only way
  const [pick, setPick] = useState(choices.length ? "" : TYPED);
  const [typed, setTyped] = useState("");
  const chosen = choices.find((c) => c.id === pick);
  const typing = pick === TYPED;
  const typedScore = Number(typed);
  const typedOk =
    /^[0-9]{3,4}$/.test(typed) && typedScore >= 400 && typedScore <= 1600 && typedScore % 10 === 0;
  return (
    <div className={ui.stack}>
      {!always && (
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
      )}
      {open && (
        <form
          className={ui.stack}
          onSubmit={(e) => {
            e.preventDefault();
            if (!chosen && !(typing && typedOk)) return;
            run(
              () =>
                actionSetStart(
                  chosen
                    ? {
                        who,
                        reason,
                        from: { source: chosen.source, sourceId: chosen.id },
                        shownScore: chosen.score,
                      }
                    : { who, reason, from: { source: "admin" }, shownScore: typedScore }
                ),
              (r) => {
                if (r.ok) {
                  setOpen(false);
                  setReason("");
                  setPick(choices.length ? "" : TYPED);
                  setTyped("");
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
              {choices.length > 0 && <option value="">Choose an exam or report</option>}
              {choices.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.source === "placement" ? "Placement exam" : "Score report"} {c.score},{" "}
                  {day(c.at)}
                </option>
              ))}
              <option value={TYPED}>A score I read on the report</option>
            </select>
          </label>
          {typing && (
            <label className={ui.field}>
              <span>Score (400 to 1600, in steps of 10)</span>
              <input
                className={ui.input}
                inputMode="numeric"
                value={typed}
                onChange={(e) => setTyped(e.target.value.trim())}
                placeholder="1200"
                aria-invalid={typed !== "" && !typedOk}
                required
              />
            </label>
          )}
          <label className={ui.field}>
            <span>Why (kept in the start&apos;s log)</span>
            <LongLine
              className={ui.input}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="The report was checked by hand"
              minLength={10}
              most={500}
              required
            />
          </label>
          <button
            className={ui.btn}
            data-kind="main"
            disabled={pending || !(chosen || (typing && typedOk))}
          >
            {pending ? "Saving" : "Set start"}
          </button>
        </form>
      )}
      <Toast said={said} />
    </div>
  );
}
