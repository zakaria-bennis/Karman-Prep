"use client";
// The pop-ups over the question screen: the question picker, the reference sheet, the keyboard
// shortcuts and "Leave this section?". One at a time; each dims the screen behind it.
import { useRef, type ReactNode } from "react";
import { useFocusTitle } from "./focus-title";
import nav from "./nav.module.css";
import { LeaveDialog } from "./LeaveDialog";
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
  unit?: "section" | "module" | "round" | "set";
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
      <NavigatorDialog compact={compact} place="facts" title="Reference" onClose={onClose}>
        <ReferenceSheet />
      </NavigatorDialog>
    );
  if (dialog === "shortcuts")
    return (
      <NavigatorDialog compact={compact} place="keys" title="Keyboard shortcuts" onClose={onClose}>
        <ShortcutsList math={math} />
      </NavigatorDialog>
    );
  if (dialog === "exit")
    return (
      <LeaveDialog
        title={`Leave this ${unit}?`}
        text={unit === "set" ? "Your answers are saved." : undefined}
        onStay={onClose}
        onLeave={onLeave}
        leaving={leaving}
      />
    );
  return null;
}

/** "Check your work": every question of a timed section as a square, five to a row, on a sheet of
 *  frosted glass that covers the background (founder, 2026-12-21: the background took the eye off
 *  the questions; a heading and the squares, no line under the heading). */
export function CheckPage({
  squares,
  onJump,
  children,
}: {
  squares: SquareInfo[];
  onJump(index: number): void;
  /** What the host has to say, under the squares: a submit that did not get through. */
  children?: ReactNode;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  useFocusTitle(title);
  return (
    <div className={nav.check}>
      <div className={nav.checkInner}>
        <h2 ref={title} className={nav.checkTitle}>
          Check your work
        </h2>
        <NavigatorGrid squares={squares} current={-1} checkPage onJump={onJump} />
        {children}
      </div>
    </div>
  );
}
