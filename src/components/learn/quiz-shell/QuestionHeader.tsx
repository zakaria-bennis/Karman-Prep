"use client";
import { lazy, Suspense } from "react";
import type { QuizMode } from "@/lib/quiz/mode";
import styles from "./pane.module.css";
import shell from "./quiz-shell.module.css";
import { BookmarkIcon, ReviewMarkIcon } from "./icons";
import motionStyles from "./tool-motion.module.css";

/** The admin's mark and Report button, loaded only when an admin has one to see. */
const GeneratedMark = lazy(() => import("@/components/admin/GeneratedMark"));

/** Question number, Mark for review and the bookmark (spec: Bluebook tools). Asking the tutor
 *  about a question is in the More menu (founder, 2026-11-17). Crossing out an answer is a small
 *  button inside each choice (Choices.tsx; founder, 2026-12-09), so there is no toggle here. On a
 *  computer and an iPad on its side the bookmark is up in the bar, beside Highlight (ShellTools);
 *  here it is only on a phone and an iPad upright. An admin also sees the "Generated" mark and its
 *  Report button on a question the generator made; students never do. */
export function QuestionHeader({
  number,
  generated,
  mode,
  markedForReview,
  bookmarked,
  bookmarkInBar,
  onToggleReview,
  onToggleBookmark,
}: {
  number: number;
  /** Admins only: the question's id when the generator made it (the mark and its Report). */
  generated?: string;
  mode: QuizMode;
  markedForReview: boolean;
  bookmarked: boolean;
  /** The bookmark is in the bar (a wide layout), not here. */
  bookmarkInBar: boolean;
  onToggleReview(): void;
  onToggleBookmark(): void;
}) {
  const on = (v: boolean) => (v ? "on" : "off");
  return (
    <div className={styles.header}>
      <span className={styles.number} aria-label={`Question ${number}`}>
        {number}
      </span>
      {generated && (
        <Suspense fallback={null}>
          <GeneratedMark questionId={generated} />
        </Suspense>
      )}
      {mode.markForReview && (
        <button
          type="button"
          className={styles.marker}
          aria-pressed={markedForReview}
          onClick={onToggleReview}
        >
          <ReviewMarkIcon state={on(markedForReview)} />
          <span>Mark for review</span>
        </button>
      )}
      <span className={styles.spacer} />
      {mode.canBookmark && !bookmarkInBar && (
        <button
          type="button"
          className={`${shell.tool} ${motionStyles.hover}`}
          data-hover="grow"
          aria-label="Bookmark"
          aria-pressed={bookmarked}
          onClick={onToggleBookmark}
        >
          <BookmarkIcon state={on(bookmarked)} />
        </button>
      )}
    </div>
  );
}
