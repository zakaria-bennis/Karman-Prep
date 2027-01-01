"use client";
// The bottom bar's one raised button: Submit section on the check page, Submit before an answer is
// graded, then Next (Finish or Review on the last question). After a miss graded in front of the
// student it holds for three seconds while it fills (use-shell-effects.ts, useMissHold).
import { useState } from "react";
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

export function PrimaryAction({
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
        aria-disabled={submitting || undefined}
        data-busy={submitting || undefined}
        aria-busy={submitting || undefined}
        onClick={() => !submitting && onSubmitSection()}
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
      onClick={() => !holding && !just && onNext()}
    >
      {last ? (grading === "end" ? "Review" : "Finish") : "Next"}
      <ChevronIcon />
    </button>
  );
}
