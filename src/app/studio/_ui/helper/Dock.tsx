"use client";

// The helper screen's two big choices, with Undo beside them.
import { Note, Undo, Words } from "./icons";
import styles from "./helper.module.css";

export type Choice = "look" | "note" | "words";

interface Props {
  choice: Choice;
  canUndo: boolean;
  undoWhat: string | null;
  onUndo: () => void;
  onPick: (c: Exclude<Choice, "look">) => void;
}

export default function Dock(p: Props) {
  return (
    <nav className={`${styles.dock} ${styles.glass}`} aria-label="What to do">
      <button
        type="button"
        className={styles.undoBtn}
        onClick={p.onUndo}
        disabled={!p.canUndo}
        aria-label={p.undoWhat ? `Undo: ${p.undoWhat}` : "Undo"}
      >
        <Undo />
        Undo
      </button>
      <button
        type="button"
        className={styles.choice}
        aria-pressed={p.choice === "note"}
        onClick={() => p.onPick("note")}
      >
        <Note />
        <span className={styles.choiceLabel}>Leave a note</span>
        <span className={styles.choiceSub}>Say what you think</span>
      </button>
      <button
        type="button"
        className={styles.choice}
        aria-pressed={p.choice === "words"}
        onClick={() => p.onPick("words")}
      >
        <Words />
        <span className={styles.choiceLabel}>Change words</span>
        <span className={styles.choiceSub}>Type new ones in place</span>
      </button>
    </nav>
  );
}
