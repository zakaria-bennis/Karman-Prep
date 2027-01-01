"use client";
// A nudge: a short email from the teacher. One a day for each student (the database holds it to that),
// so a student who had one says when instead of offering another. To everyone who has gone quiet, it asks first.
import { useState } from "react";
import { count } from "@/components/portal-kit/format";
import { nudgeStudents } from "../actions";
import { Problem, useAct } from "./act";
import { Ask } from "./Ask";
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
  asks,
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
  /** Says how many it goes to, and waits for a yes. */
  asks?: boolean;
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
  const button = (press: () => void) => (
    <button
      type="button"
      className={BTN[tone]}
      data-now
      disabled={done || !all.length}
      aria-label={done ? undefined : hears}
      aria-busy={act.pending || undefined}
      onClick={press}
    >
      {done ? "Nudged" : label}
    </button>
  );
  const send = () => nudgeStudents({ to: all, assignmentId: assignmentId ?? null });
  if (asks) {
    const n = all.reduce((sum, x) => sum + x.seatIds.length, 0);
    return (
      <Ask
        title={`Nudge ${count(n)} ${n === 1 ? "student" : "students"}?`}
        yes="Send the nudge"
        no="Cancel"
        danger={false}
        act={send}
        after={() => setDone(true)}
        trigger={button}
      >
        Each one gets a short email from you.
      </Ask>
    );
  }
  return (
    <>
      {button(() => act.run(send, (r) => r.ok && setDone(true)))}
      <Problem of={act} />
    </>
  );
}
