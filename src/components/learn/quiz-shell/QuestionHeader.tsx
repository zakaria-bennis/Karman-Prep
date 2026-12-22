"use client";
import { lazy, Suspense } from "react";
import type { QuizMode } from "@/lib/quiz/mode";
import styles from "./pane.module.css";
import shell from "./quiz-shell.module.css";
import { BookmarkIcon, CrossOutIcon } from "./icons";
import { useCrossMode } from "./cross-mode";
import motionStyles from "./tool-motion.module.css";

/** The admin's mark and Report button, loaded only when an admin has one to see. */
const GeneratedMark = lazy(() => import("@/components/admin/GeneratedMark"));

/** Question number and the bookmark. The bookmark is also how a student marks a question to come
 *  back to in a timed section, so there is no separate Mark for review (founder, 2026-12-18).
 *  Send to tutor is under the explanation (founder, 2026-12-18). Crossing out an answer is a small
 *  button inside each choice on a wider screen (Choices.tsx; founder, 2026-12-09); on a phone it is
 *  a switch here, beside the bookmark (cross-mode.tsx; founder, 2026-12-20). On a
 *  computer and an iPad on its side the bookmark is up in the bar, beside Highlight (ShellTools);
 *  here it is only on a phone and an iPad upright. An admin also sees the "Generated" mark and its
 *  Report button on a question the generator made; students never do. */
export function QuestionHeader({
  number,
  generated,
  mode,
  bookmarked,
  bookmarkInBar,
  onToggleBookmark,
}: {
  number: number;
  /** Admins only: the question's id when the generator made it (the mark and its Report). */
  generated?: string;
  mode: QuizMode;
  bookmarked: boolean;
  /** The bookmark is in the bar (a wide layout), not here. */
  bookmarkInBar: boolean;
  onToggleBookmark(): void;
}) {
  const on = (v: boolean) => (v ? "on" : "off");
  const crossMode = useCrossMode();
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
      <span className={styles.spacer} />
      {crossMode && (
        <button
          type="button"
          className={`${shell.tool} ${motionStyles.hover}`}
          data-hover="grow"
          aria-label="Cross out answers"
          aria-pressed={crossMode.on}
          onClick={crossMode.toggle}
        >
          <CrossOutIcon state={on(crossMode.on)} />
        </button>
      )}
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
