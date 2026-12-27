"use client";
// The one main button of a full-length exam's results (founder's list, item 58, 2026-12-24): the student's
// own mistakes from this exam, up to ten at a time, the skill that cost the most points first, each with its
// explanation. With none left it says so. The server decides again what is still missed
// (src/lib/play/server/play-runs.ts), so this only counts.
import { Check } from "@/app/dashboard/student/_portal/MistakeLogFix";
import { StartArrow } from "@/app/dashboard/student/_portal/StartArrow";
import kit from "@/components/portal-kit/kit.module.css";
import { QUESTIONS, reviewMinutes } from "@/lib/study-plan/minutes";
import styles from "./exam-fix.module.css";

export function ExamFix({
  left,
  onFix,
}: {
  /** How many of the exam's missed questions are still to put right; null when it could not be read. */
  left: number | null;
  onFix: (from: Element) => void;
}) {
  if (left === 0)
    return (
      <p className={styles.done}>
        <Check />
        You fixed every question you missed
      </p>
    );
  const now = left === null ? null : Math.min(left, QUESTIONS.review);
  const what = "Fix what cost you the most points";
  const minutes = now && reviewMinutes(now);
  const much = now && `${now} ${now === 1 ? "question" : "questions"}, ${minutes} min`;
  return (
    <div className={styles.fix}>
      <button
        type="button"
        className={`${kit.go} ${kit.start}`}
        aria-label={much ? `${what}: ${much}` : what}
        onClick={(e) => onFix(e.currentTarget)}
      >
        <span>{what}</span>
        {now && <small>{minutes} min</small>}
        <StartArrow />
      </button>
      {much && <p>{much}</p>}
    </div>
  );
}
