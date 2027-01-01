"use client";

// A tutor's sessions past their end that may still be held (lib/bookings/join-window.ts), for Today, Schedule and the
// class page. One whose status is sent, or that the tutor ended here, is over.
import { useRunningOver } from "@/app/dashboard/student/_portal/useRunningOver";
import { useDoneToday } from "./doneToday";
import { actionSessionEnded } from "./ended-actions";

type Of = {
  id: string;
  start: string;
  end: string;
  kind: "private" | "class" | "own";
  cohortId: string | null;
};

const endOf = (s: { end: string }) => Date.parse(s.end);
/** An outside tutor's own session has no record from Zoom: it stands its fifteen minutes. */
const ask = async (s: Of) =>
  s.kind === "own"
    ? false
    : actionSessionEnded({
        id: s.id,
        start: s.start,
        cohortId: s.kind === "class" ? s.cohortId : null,
      });

export function useStillHeld<T extends Of & { status: string; noteSent: boolean }>(
  sessions: readonly T[],
  now: number
): T[] {
  const done = useDoneToday();
  return useRunningOver(
    sessions.filter(
      (s) =>
        s.status === "scheduled" &&
        // a class's note to its students is no end to it
        (s.kind === "class" || !s.noteSent) &&
        !done.some((d) => d.id === `ended ${s.id}`)
    ),
    endOf,
    now,
    ask
  );
}
