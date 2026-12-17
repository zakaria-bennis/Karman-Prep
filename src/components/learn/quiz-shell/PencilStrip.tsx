"use client";
// The pencil's tray: one small pane of glass with everything the hand needs and nothing to open.
// Pen or eraser (the glass slides between them), the five inks side by side so a colour is one
// tap, then undo and redo. With the eraser in hand the inks give way to Clear all, since that is
// when a student wants it. (Founder, 2026-11-17: drawing "really nice and easy", erasing and
// undoing "really easy and intuitive", switching pen colour easy.)
import { motion } from "framer-motion";
import type { PenIndex } from "@/lib/quiz/ink/types";
import shell from "./quiz-shell.module.css";
import styles from "./ink.module.css";
import { EraserIcon, PenIcon, RedoIcon, UndoIcon } from "./icons";
import { SPRING, useShellMotion } from "./motion";
import type { PencilTool } from "./pencil-context";

/** The inks in order. The first is black by day and white by night. */
export const PENS: { pen: PenIndex; name: string }[] = [
  { pen: 1, name: "Ink" },
  { pen: 2, name: "Gold" },
  { pen: 3, name: "Red" },
  { pen: 4, name: "Blue" },
  { pen: 5, name: "Green" },
];

export function PencilStrip({
  tool,
  pen,
  canUndo,
  canRedo,
  canClear,
  onTool,
  onPen,
  onUndo,
  onRedo,
  onClear,
}: {
  tool: PencilTool;
  pen: PenIndex;
  canUndo: boolean;
  canRedo: boolean;
  canClear: boolean;
  onTool(t: PencilTool): void;
  onPen(p: PenIndex): void;
  onUndo(): void;
  onRedo(): void;
  onClear(): void;
}) {
  const { reduced } = useShellMotion();
  const pick = (t: PencilTool, word: string, icon: React.ReactNode) => (
    <button
      type="button"
      className={styles.toolPick}
      aria-pressed={tool === t}
      aria-label={word}
      onClick={() => onTool(t)}
    >
      <span className={styles.pickFace}>
        {icon}
        <span className={styles.word}>{word}</span>
      </span>
    </button>
  );
  return (
    <div className={styles.strip}>
      <motion.div
        className={`${styles.tray} ${shell.glass}`}
        role="toolbar"
        aria-label="Pencil tools"
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={reduced ? { duration: 0.15 } : SPRING}
      >
        <div className={styles.seg} data-tool={tool} data-still={reduced || undefined}>
          <span className={styles.thumb} aria-hidden="true" />
          {pick("pen", "Pen", <PenIcon state="on" tip={`var(--quiz-pen-${pen})`} />)}
          {pick("eraser", "Eraser", <EraserIcon />)}
        </div>
        {tool === "pen" ? (
          <div className={styles.inks} role="radiogroup" aria-label="Pen color">
            {PENS.map((p) => (
              <button
                key={p.pen}
                type="button"
                role="radio"
                aria-checked={pen === p.pen}
                aria-label={p.name}
                className={styles.ink}
                onClick={() => onPen(p.pen)}
              >
                <span
                  className={styles.inkDot}
                  style={{ background: `var(--quiz-pen-${p.pen})` }}
                />
              </button>
            ))}
          </div>
        ) : (
          <button type="button" className={styles.clear} disabled={!canClear} onClick={onClear}>
            Clear all
          </button>
        )}
        <span className={styles.rule} aria-hidden="true" />
        <button
          type="button"
          className={styles.act}
          aria-label="Undo"
          title="Undo"
          disabled={!canUndo}
          onClick={onUndo}
        >
          <UndoIcon />
        </button>
        <button
          type="button"
          className={styles.act}
          aria-label="Redo"
          title="Redo"
          disabled={!canRedo}
          onClick={onRedo}
        >
          <RedoIcon />
        </button>
      </motion.div>
    </div>
  );
}
