"use client";
// The pop-ups over the question screen: the question picker, the reference sheet, the keyboard
// shortcuts and "Leave this section?". One at a time; each dims the screen behind it.
import nav from "./nav.module.css";
import styles from "./quiz-shell.module.css";
import { ShortcutsList } from "./MoreMenu";
import { NavigatorDialog, NavigatorGrid, QuestionPicker, type SquareInfo } from "./Navigator";
import { ReferenceSheet } from "./ReferenceSheet";

export type ShellDialog = "nav" | "reference" | "shortcuts" | "exit" | null;

export function ShellDialogs({
  dialog,
  compact,
  section,
  unit = "section",
  squares,
  index,
  math,
  onClose,
  onJump,
  onLeave,
  leaving = false,
}: {
  dialog: ShellDialog;
  compact: boolean;
  section: string;
  unit?: "section" | "module" | "round";
  squares: SquareInfo[];
  index: number;
  math: boolean;
  onClose(): void;
  onJump(index: number): void;
  onLeave(): void;
  /** Leave was pressed and the host is still saving: the button is busy. */
  leaving?: boolean;
}) {
  if (dialog === "nav")
    return (
      <NavigatorDialog compact={compact} title={section} onClose={onClose}>
        <QuestionPicker squares={squares} current={index} onJump={onJump} />
      </NavigatorDialog>
    );
  if (dialog === "reference")
    return (
      <NavigatorDialog compact={compact} title="Reference" onClose={onClose}>
        <ReferenceSheet />
      </NavigatorDialog>
    );
  if (dialog === "shortcuts")
    return (
      <NavigatorDialog compact={compact} title="Keyboard shortcuts" onClose={onClose}>
        <ShortcutsList math={math} />
      </NavigatorDialog>
    );
  if (dialog === "exit")
    return (
      <NavigatorDialog compact={compact} title={`Leave this ${unit}?`} onClose={onClose}>
        <p>The timer keeps running while you are away.</p>
        <div className={nav.checkActions}>
          <button type="button" className={styles.tool} onClick={onClose}>
            Stay
          </button>
          <button
            type="button"
            className={styles.tool}
            disabled={leaving}
            aria-busy={leaving || undefined}
            onClick={onLeave}
          >
            Leave
          </button>
        </div>
      </NavigatorDialog>
    );
  return null;
}

/** "Check your work": every question of a timed section as a square, five to a row, on a sheet of
 *  frosted glass that covers the background (founder, 2026-12-21: the background took the eye off
 *  the questions; a heading and the squares, no line under the heading). */
export function CheckPage({
  squares,
  onJump,
}: {
  squares: SquareInfo[];
  onJump(index: number): void;
}) {
  return (
    <div className={nav.check}>
      <div className={nav.checkInner}>
        <h2 className={nav.checkTitle}>Check your work</h2>
        <NavigatorGrid squares={squares} current={-1} checkPage onJump={onJump} />
      </div>
    </div>
  );
}
