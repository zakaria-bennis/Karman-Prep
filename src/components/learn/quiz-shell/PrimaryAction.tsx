"use client";
// The bottom bar's one raised button: Submit section on the check page, Submit before an answer is
// graded, then Next (Finish or Review on the last question). After a miss graded in front of the
// student it holds for three seconds while it fills (use-shell-effects.ts, useMissHold).
import { useLayoutEffect, useRef, useState } from "react";
import { unreadyNote } from "@/lib/quiz/answer-box";
import styles from "./quiz-shell.module.css";
import { ChevronIcon } from "./icons";

/** Is the question in front of the student the run's last? An endless run hands the shell one
 *  question more than it has answered, so by the count every question is "the last": there it is the
 *  last only once every heart is gone (walk, 2026-12-01: the button said Finish after each answer
 *  and then went on to the next question). */
export const isLastQuestion = (
  index: number,
  total: number,
  endless?: { hearts: number; lost: number }
): boolean => (endless ? endless.lost >= endless.hearts : index + 1 >= total);

/** Next pressed twice to be sure: this soon after a question came on screen it was not seen yet. */
const SEEN_MS = 400;
/** Submit section stands where Review stood: this soon after the check page came it is not meant. */
const CHECK_SEEN_MS = 700;
/** Presses this close together (a key held down too) are one. */
const BURST_MS = 250;
/** When Submit section was last pressed. The next module brings a bar of its own, and a second press fell on its
 *  Next: question 1 was passed unseen (blind test, 2027-01-01). */
let submitted = -Infinity;

export function PrimaryAction({
  place,
  checking,
  submitting = false,
  unit = "section",
  grading,
  graded,
  answer,
  holding,
  just = false,
  last,
  onSubmitSection,
  onSubmit,
  onNext,
}: {
  /** What is on screen: the question's number, or the check page. */
  place: number | "check";
  checking: boolean;
  /** The section is on its way to the server: Submit says it is working and ignores presses. */
  submitting?: boolean;
  /** What is being submitted: a section, an exam's module, a time trial's round. */
  unit?: "section" | "module" | "round" | "set";
  grading: "instant" | "end" | "locked";
  /** The question in front of the student has been graded. */
  graded: boolean;
  answer: string | null;
  holding: boolean;
  /** The grade came a moment ago (use-shell-effects.ts, useJustGraded): a press does nothing yet. */
  just?: boolean;
  last: boolean;
  onSubmitSection(): void;
  /** A host that grades on the server hands back its promise, and the button waits on it. */
  onSubmit(answer: string): void | false | null | Promise<void>;
  onNext(): void;
}) {
  // Between the press and the grade the button says it is working (walk, 2026-12-01: nothing on
  // screen changed for the two seconds or more a grade takes, and students pressed again).
  const [sending, setSending] = useState(false);
  const shown = useRef({ place, at: -CHECK_SEEN_MS });
  const pressed = useRef(-BURST_MS);
  // the check page came a moment ago: Submit says so too, for a screen reader
  const [fresh, setFresh] = useState(false);
  useLayoutEffect(() => {
    if (shown.current.place === place) return;
    shown.current = { place, at: performance.now() };
    setFresh(place === "check");
    if (place !== "check") return;
    const seen = window.setTimeout(() => setFresh(false), CHECK_SEEN_MS);
    return () => window.clearTimeout(seen);
  }, [place]);
  const next = () => {
    pressed.current = performance.now();
    if (pressed.current - submitted < CHECK_SEEN_MS) return;
    if (pressed.current - shown.current.at >= SEEN_MS) onNext();
  };
  const submitSection = () => {
    const now = performance.now();
    const burst = now - pressed.current < BURST_MS;
    pressed.current = now;
    submitted = now;
    if (submitting) return;
    if (!burst && now - shown.current.at >= CHECK_SEEN_MS) onSubmitSection();
  };
  const send = (picked: string) => {
    const sent = onSubmit(picked);
    if (!(sent instanceof Promise)) return;
    setSending(true);
    void sent.finally(() => setSending(false));
  };
  if (checking)
    return (
      <button
        type="button"
        className={styles.primary}
        data-just={fresh || undefined}
        aria-disabled={submitting || fresh || undefined}
        data-busy={submitting || undefined}
        aria-busy={submitting || undefined}
        onClick={submitSection}
      >
        Submit {unit}
        <ChevronIcon />
      </button>
    );
  // Not ready is aria-disabled, never disabled: a disabled button drops the keyboard's focus to the page,
  // and after Submit and after Next a keyboard user had to Tab from the top again (keyboard run, 2026-12-02).
  const off = !answer || sending;
  // a typed answer that is no number yet looks off too, but a press still has the box say what is missing
  const unready = !!answer && !/^[A-D]$/.test(answer) && !!unreadyNote(answer);
  if (grading === "instant" && !graded)
    return (
      <button
        type="button"
        className={styles.primary}
        aria-disabled={off || unready || undefined}
        data-busy={sending || undefined}
        aria-busy={sending || undefined}
        onClick={() => !off && answer && send(answer)}
      >
        Submit
        <ChevronIcon />
      </button>
    );
  return (
    <button
      type="button"
      className={styles.primary}
      data-holding={holding || undefined}
      data-just={just || undefined}
      aria-disabled={holding || just || undefined}
      onClick={() => !holding && !just && next()}
    >
      {last ? (grading === "end" ? "Review" : "Finish") : "Next"}
      <ChevronIcon />
    </button>
  );
}
