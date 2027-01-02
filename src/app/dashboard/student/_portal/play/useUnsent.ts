import { useEffect, useRef, useState } from "react";
import { NOT_SENT } from "@/components/learn/quiz-shell/QuizAlert";
import { moveSectionStart } from "@/lib/quiz/workspace";

/**
 * An answer that did not reach Karman (no connection, a server's hiccup): the question and the picked answer
 * stay in sight with the message, Submit sends it again, and the time from the first press to the one that gets
 * through is nobody's: the clock stands still and the wait is not counted as work.
 */
export function useUnsent(attemptKey: string) {
  const [unsent, setUnsent] = useState<{
    index: number;
    at: number;
    text: string;
    tries: number;
  } | null>(null);
  /** The clock's start, once a wait has moved it. */
  const [startedAtMs, setStart] = useState<number>();
  // left while it waits: that wait is nobody's either when the set is opened again
  const waiting = useRef<number | null>(null);
  useEffect(() => void (waiting.current = unsent?.at ?? null), [unsent]);
  useEffect(
    () => () => {
      if (waiting.current) moveSectionStart(attemptKey, Math.max(0, Date.now() - waiting.current));
      waiting.current = null;
    },
    [attemptKey]
  );
  return {
    startedAtMs,
    clockHeldAt: unsent?.at,
    /** The message for the question it is about. */
    textAt: (index: number) => (unsent?.index === index ? unsent.text : null),
    /** How often it has failed: the message comes back into sight each time. */
    tries: unsent?.tries,
    /** When this answer was first sent. */
    sentAt: () => unsent?.at ?? Date.now(),
    missed: (index: number, at: number, text = NOT_SENT) =>
      setUnsent((last) => ({ index, at, text, tries: (last?.tries ?? 0) + 1 })),
    /** It got through: how long that took since the first press that failed. */
    through: () => {
      if (!unsent) return 0;
      const waited = Math.max(0, Date.now() - unsent.at);
      setStart(moveSectionStart(attemptKey, waited));
      setUnsent(null);
      return waited;
    },
  };
}
