"use client";
// A nudge: a short email from the teacher. One a day for each student (the database holds it to that),
// so a student who had one says when instead of offering another.
import { useState } from "react";
import { nudgeStudents } from "../actions";
import { Problem, useAct } from "./act";
import { BTN, type BtnTone } from "./btn";

export interface NudgeTo {
  classId: string;
  seatIds: string[];
}

export function NudgeButton({
  classId,
  seatIds,
  more = [],
  assignmentId,
  label,
  hears,
  sent,
  tone = "quiet",
}: NudgeTo & {
  /** Students of the teacher's other classes, nudged with the same press. */
  more?: NudgeTo[];
  assignmentId?: string;
  label: string;
  /** What a screen reader hears when the label alone is not enough. */
  hears?: string;
  /** What it says instead when everyone had one already. */
  sent?: string;
  tone?: BtnTone;
}) {
  const act = useAct();
  const [done, setDone] = useState(false);
  const all = [{ classId, seatIds }, ...more].filter((x) => x.seatIds.length);
  if (sent && !done)
    return (
      <button type="button" className={BTN[tone]} disabled>
        {sent}
      </button>
    );
  return (
    <>
      <button
        type="button"
        className={BTN[tone]}
        data-now
        disabled={done || !all.length}
        aria-label={done ? undefined : hears}
        aria-busy={act.pending || undefined}
        onClick={() =>
          act.run(
            async () => {
              const got = await Promise.all(
                all.map((x) => nudgeStudents({ ...x, assignmentId: assignmentId ?? null }))
              );
              return got.find((r) => !r.ok) ?? got[0];
            },
            (r) => setDone(r.ok)
          )
        }
      >
        {done ? "Nudged" : label}
      </button>
      <Problem of={act} />
    </>
  );
}
