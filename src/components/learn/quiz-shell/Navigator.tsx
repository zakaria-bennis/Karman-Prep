"use client";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { unreadyNote } from "@/lib/quiz/answer-box";
import type { QuizMode } from "@/lib/quiz/mode";
import type { QuestionWorkspace } from "@/lib/quiz/workspace";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import styles from "./nav.module.css";
import shell from "./quiz-shell.module.css";
import { BookmarkIcon, CloseIcon } from "./icons";
import { BOUNCE, SPRING, useShellMotion } from "./motion";

export type SquareInfo = {
  index: number;
  locked: boolean;
  answered: boolean;
  bookmarked: boolean;
  verdict: "correct" | "wrong" | null;
  /** Put right with a second chance. */
  rescued?: boolean;
};

export function squareName(s: SquareInfo): string {
  const parts = [`Question ${s.index + 1}`];
  if (s.locked) parts.push("locked");
  else parts.push(s.answered ? "answered" : "unanswered");
  if (s.bookmarked) parts.push("bookmarked");
  if (s.verdict) parts.push(s.verdict);
  if (s.rescued) parts.push("put right");
  return parts.join(", ");
}

/** What stands in a typed answer's box but is no number ("1.2.3", a lone minus) answers nothing. */
const isAnswer = (q: StudentQuizQuestion | undefined, answer: string | null | undefined) =>
  !!answer && (q?.answer_format !== "numeric_entry" || !unreadyNote(answer));

export function squaresFor(
  total: number,
  questions: StudentQuizQuestion[],
  workspaces: Record<string, QuestionWorkspace>,
  reviews: Record<string, StudentQuizReview>,
  saved: Record<string, unknown>,
  mode: QuizMode,
  putRight?: (questionId: string) => boolean
): SquareInfo[] {
  return Array.from({ length: total }, (_, index) => {
    const q = questions[index];
    const ws = q ? workspaces[q.id] : undefined;
    const review = q ? reviews[q.id] : undefined;
    return {
      index,
      locked: !q,
      answered: isAnswer(q, ws?.answer) || !!review,
      bookmarked: !!(q && saved[q.id]),
      verdict:
        mode.grading === "instant" && review ? (review.isCorrect ? "correct" : "wrong") : null,
      ...(q && putRight?.(q.id) ? { rescued: true } : {}),
    };
  });
}

/**
 * Squares per row (founder, 2026-11-08): rows that come out even, as few rows as reads well.
 * Daily 10 is one row of 10; a Reading and Writing module (27) is rows of 9; a Math module (22)
 * rows of 11; anything with no even split (Endless) rows of 10.
 */
export function columnsFor(total: number): number {
  if (total <= 12) return Math.max(1, total);
  for (let c = 12; c >= 6; c--) if (total % c === 0) return c;
  return 10;
}

/** The same on a phone 320 to 374 wide, where more than nine in a row are under 24 pixels each. */
export function narrowColumnsFor(total: number): number {
  const wide = columnsFor(total);
  if (wide <= 9) return wide;
  return total <= 12 ? Math.ceil(total / 2) : 8;
}

/** Which squares the picker is looking for; the rest stay in place, dimmed. */
export type SquareFilter = "all" | "open" | "missed" | "saved";

export function squareMatches(s: SquareInfo, filter: SquareFilter): boolean {
  if (filter === "open") return !s.locked && !s.answered;
  if (filter === "missed") return s.verdict === "wrong";
  if (filter === "saved") return s.bookmarked;
  return true;
}

const FILTER_WORD: Record<SquareFilter, string> = {
  all: "All",
  open: "Unanswered",
  missed: "Missed",
  saved: "Bookmarked",
};

/** The filters worth offering: All, then each kind that has at least one question in it. A quiz
 *  that grades as it goes has nothing unanswered behind the student, so it offers Missed. */
export function filtersFor(squares: SquareInfo[]): { filter: SquareFilter; count: number }[] {
  const graded = squares.some((s) => s.verdict);
  const kinds: SquareFilter[] = [graded ? "missed" : "open", "saved"];
  const found = kinds
    .map((filter) => ({ filter, count: squares.filter((s) => squareMatches(s, filter)).length }))
    .filter((f) => f.count > 0);
  // a section with nothing answered yet has no use for "Unanswered: all of them"
  const useful = found.filter((f) => f.count < squares.length);
  return useful.length ? [{ filter: "all", count: squares.length }, ...useful] : [];
}

/** The expanded question selector: a word or two to look for, then every question as a tile of
 *  glass. One look says where the student is, what is done and what was marked. */
export function QuestionPicker({
  squares,
  current,
  onJump,
}: {
  squares: SquareInfo[];
  current: number;
  onJump(index: number): void;
}) {
  const [filter, setFilter] = useState<SquareFilter>("all");
  const filters = filtersFor(squares);
  const shown = filters.some((f) => f.filter === filter) ? filter : "all";
  return (
    <>
      {filters.length > 0 && (
        <div className={styles.filters} role="group" aria-label="Show">
          {filters.map((f) => (
            <button
              key={f.filter}
              type="button"
              className={styles.filter}
              aria-pressed={shown === f.filter}
              onClick={() => setFilter(f.filter)}
            >
              {FILTER_WORD[f.filter]}
              <span className={styles.filterCount}>{f.count}</span>
            </button>
          ))}
        </div>
      )}
      <NavigatorGrid squares={squares} current={current} filter={shown} onJump={onJump} />
      {squares.some((s) => s.locked) && (
        <p className={styles.lockedNote}>Each question opens after you answer the one before it.</p>
      )}
    </>
  );
}

/** The grid of every question in the section (spec: Navigator). */
export function NavigatorGrid({
  squares,
  current,
  onJump,
  checkPage = false,
  filter = "all",
}: {
  squares: SquareInfo[];
  current: number;
  onJump(index: number): void;
  checkPage?: boolean;
  filter?: SquareFilter;
}) {
  const { reduced } = useShellMotion();
  return (
    <ul
      className={styles.grid}
      data-check={checkPage || undefined}
      style={
        {
          "--nav-cols": checkPage ? 5 : columnsFor(squares.length),
          "--nav-cols-narrow": checkPage ? 5 : narrowColumnsFor(squares.length),
        } as React.CSSProperties
      }
    >
      {squares.map((s, i) => (
        // the dimming is on the cell: the tile's own opacity belongs to its entrance
        <li
          key={i}
          className={styles.cell}
          data-dim={!squareMatches(s, filter) || undefined}
          data-locked={s.locked || undefined}
        >
          <motion.button
            type="button"
            className={styles.square}
            data-state={s.locked ? "locked" : (s.verdict ?? (s.answered ? "answered" : "open"))}
            data-rescued={s.rescued || undefined}
            data-saved={s.bookmarked || undefined}
            aria-current={i === current ? "true" : undefined}
            aria-label={squareName(s)}
            disabled={s.locked}
            onClick={() => onJump(i)}
            initial={
              reduced
                ? false
                : checkPage
                  ? { opacity: 0, y: 16, scale: 0.8 }
                  : { opacity: 0, scale: 0.85 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={
              reduced
                ? { duration: 0 }
                : { ...BOUNCE, delay: Math.min(i, 30) * (checkPage ? 0.018 : 0.008) }
            }
          >
            <span aria-hidden="true">{i + 1}</span>
            {s.bookmarked && (
              <span className={styles.savedMark} aria-hidden="true">
                <BookmarkIcon state="on" size={12} />
              </span>
            )}
          </motion.button>
        </li>
      ))}
    </ul>
  );
}

/** A sheet on phones and a popover elsewhere. Esc closes it and returns focus. */
export function NavigatorDialog({
  compact,
  place = "foot",
  title,
  onClose,
  children,
}: {
  compact: boolean;
  /** On a tablet or a computer: over the count that opened it, or in the middle of the screen, as wide as what is
   *  in it asks (wide.css). */
  place?: "foot" | "facts" | "keys";
  title: string;
  onClose(): void;
  children: React.ReactNode;
}) {
  const { reduced } = useShellMotion();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    box.current?.focus();
    return () => previous?.focus?.();
  }, []);
  // Escape closes it, wherever the cursor happens to be
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  /** Tab goes round what is in the window, never to the page behind. */
  const keepIn = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab") return;
    const all = [
      ...e.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]"),
    ];
    const at = document.activeElement;
    const edge = e.shiftKey ? all[0] : all[all.length - 1];
    if (at !== edge && !(e.shiftKey && at === e.currentTarget)) return;
    e.preventDefault();
    (e.shiftKey ? all[all.length - 1] : all[0])?.focus();
  };
  return (
    <div
      data-dialog-place={compact ? undefined : place}
      className={styles.scrim}
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onKeyDown={keepIn}
        className={`${compact ? styles.sheet : styles.popover} ${shell.glass}`}
        initial={
          reduced ? { opacity: 0 } : compact ? { y: "100%" } : { opacity: 0, y: 24, scale: 0.96 }
        }
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={reduced ? { duration: 0.15 } : SPRING}
        drag={compact && !reduced ? "y" : false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.08, bottom: 0.5 }}
        onDragEnd={(_, info) => info.offset.y > 120 && onClose()}
      >
        {compact && <span className={styles.grab} aria-hidden="true" />}
        <div className={styles.dialogHead}>
          <h2 className={styles.dialogTitle}>{title}</h2>
          <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
            <CloseIcon size={18} />
          </button>
        </div>
        {children}
      </motion.div>
    </div>
  );
}
