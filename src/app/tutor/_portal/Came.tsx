"use client";

// A Private session that is over: who was there and when, by Zoom, and what that means for its status and pay
// (src/lib/attendance/rules.ts). There is nothing to press: Zoom's record decides, and the founder what it leaves unclear.
import { cameWords } from "@/lib/attendance/rules";
import type { TutorSession } from "@/lib/tutor-portal/types";
import s from "./schedule.module.css";

const MEANS: Record<string, (first: string) => string> = {
  no_show: (first) =>
    `${first} never came. No status is asked for, and it counts in your pay in full.`,
  not_held: () => "This session wasn't held, so it has no status and isn't in your pay.",
  unclear: () => "We're checking what Zoom recorded. Its pay waits until then.",
};

export function Came({ of, first }: { of: Pick<TutorSession, "came" | "status">; first: string }) {
  const { came, status } = of;
  return (
    <>
      {came && (
        <dl className={s.came}>
          <div>
            <dt>{first}</dt>
            <dd>{came.student ? cameWords(came.student) : "Didn't join"}</dd>
          </div>
          <div>
            <dt>You</dt>
            <dd>{came.tutor ? cameWords(came.tutor) : "Didn't join"}</dd>
          </div>
        </dl>
      )}
      {MEANS[status] && <p className={s.when}>{MEANS[status](first)}</p>}
    </>
  );
}
