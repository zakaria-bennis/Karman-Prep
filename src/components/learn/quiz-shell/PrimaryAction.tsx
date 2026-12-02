"use client";
// The bottom bar's one raised button: Submit section on the check page, Submit before an answer is
// graded, then Next (Finish or Review on the last question). After a miss graded in front of the
// student it holds for three seconds while it fills (use-shell-effects.ts, useMissHold).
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
  grading,
  graded,
  answer,
  holding,
  last,
  onSubmitSection,
  onSubmit,
  onNext,
}: {
  checking: boolean;
  grading: "instant" | "end" | "locked";
  /** The question in front of the student has been graded. */
  graded: boolean;
  answer: string | null;
  holding: boolean;
  last: boolean;
  onSubmitSection(): void;
  onSubmit(answer: string): void;
  onNext(): void;
}) {
  if (checking)
    return (
      <button type="button" className={styles.primary} onClick={onSubmitSection}>
        Submit section
        <ChevronIcon />
      </button>
    );
  if (grading === "instant" && !graded)
    return (
      <button
        type="button"
        className={styles.primary}
        disabled={!answer}
        onClick={() => answer && onSubmit(answer)}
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
      disabled={holding}
      onClick={onNext}
    >
      {last ? (grading === "end" ? "Review" : "Finish") : "Next"}
      <ChevronIcon />
    </button>
  );
}
