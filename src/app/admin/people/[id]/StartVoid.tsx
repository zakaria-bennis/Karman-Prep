"use client";

// Void the guarantee's saved start, with a reason, and optionally put another of the student's own
// finished placement exams or reports in its place. The only way a saved start changes; the server
// checks the admin and logs it (start-actions.ts).
import { useState } from "react";
import { Toast, useAction } from "../../_portal/client";
import ui from "../../_portal/admin.module.css";
import { day } from "../../_portal/ui";
import { actionVoidStart } from "../start-actions";
import { LongLine } from "../../_portal/long";
import { useFormDraft } from "../../_portal/draft";

const NOTHING = { reason: "", pick: "" };

export function StartVoid({
  startId,
  choices,
}: {
  startId: string;
  choices: Array<{ source: "placement" | "report"; id: string; score: number; at: string }>;
}) {
  const { run, pending, said } = useAction();
  const { form, put, typed, reset } = useFormDraft(`start-void:${startId}`, NOTHING);
  const { reason, pick } = form;
  // open on its own when words he typed came back
  const [opened, setOpen] = useState<boolean | null>(null);
  const open = opened ?? typed;
  const chosen = choices.find((c) => c.id === pick);
  return (
    <div className={ui.stack}>
      <div className={ui.actions}>
        <button
          type="button"
          className={ui.btn}
          data-kind="small"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          Void the start
        </button>
      </div>
      {open && (
        <form
          className={ui.stack}
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () =>
                actionVoidStart({
                  startId,
                  reason,
                  ...(chosen
                    ? {
                        replaceWith: { source: chosen.source, sourceId: chosen.id },
                        shownScore: chosen.score,
                      }
                    : {}),
                }),
              (r) => {
                if (r.ok) {
                  setOpen(false);
                  reset();
                }
              }
            );
          }}
        >
          <label className={ui.field}>
            <span>Why (kept in the start&apos;s log)</span>
            <LongLine
              className={ui.input}
              value={reason}
              onChange={(e) => put({ reason: e.target.value })}
              placeholder="The report was edited"
              minLength={10}
              most={500}
              required
            />
          </label>
          <label className={ui.field}>
            <span>Put in its place</span>
            <select
              className={ui.select}
              value={pick}
              onChange={(e) => put({ pick: e.target.value })}
            >
              <option value="">
                Nothing: the family sees In review until an admin sets a start
              </option>
              {choices.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.source === "placement" ? "Placement exam" : "Score report"} {c.score},{" "}
                  {day(c.at)}
                </option>
              ))}
            </select>
          </label>
          <button className={ui.btn} data-kind="danger" disabled={pending}>
            {pending ? "Saving" : chosen ? "Void and replace" : "Void the start"}
          </button>
        </form>
      )}
      <Toast said={said} />
    </div>
  );
}
