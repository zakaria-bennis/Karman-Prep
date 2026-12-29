import { useEffect, useRef } from "react";
import { keepSpent, keptSpent } from "./open-times";

/**
 * The time the question on screen has had, in a run answered one at a time (a skill set, Daily 10, Endless).
 * Kept in the tab as the page goes, so a reload goes on from it instead of starting the question again;
 * the time the page was closed is not counted.
 * `openId`: the question waiting for its answer; none while an answer's feedback is up.
 * `until`: where its time stands still, when that is not now (an answer that did not get through).
 */
export function useQuestionTime(
  runId: string,
  openId: string | undefined,
  until: () => number = Date.now
) {
  const startedAt = useRef<number | null>(null);
  startedAt.current ??= Date.now() - ((openId && keptSpent(runId)[openId]) || 0);
  const had = (at: number) => Math.max(0, at - (startedAt.current ?? at));

  const keep = useRef(() => {});
  useEffect(() => {
    keep.current = () => {
      if (openId) keepSpent(runId, { [openId]: had(until()) });
    };
  });
  useEffect(() => {
    const goes = () => keep.current();
    const hides = () => void (document.hidden && goes());
    window.addEventListener("pagehide", goes);
    document.addEventListener("visibilitychange", hides);
    return () => {
      goes();
      window.removeEventListener("pagehide", goes);
      document.removeEventListener("visibilitychange", hides);
    };
  }, []);

  return {
    /** Whole seconds the question has had by `at`. */
    seconds: (at: number) => Math.min(86400, Math.round(had(at) / 1000)),
    /** A wait that was not the student's. */
    skip: (ms: number) => void (startedAt.current = (startedAt.current ?? Date.now()) + ms),
    /** The next question comes up. */
    restart: () => void (startedAt.current = Date.now()),
  };
}
