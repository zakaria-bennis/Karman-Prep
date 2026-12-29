"use client";
import { CrossOutIcon } from "./icons";
import styles from "./choice-tools.module.css";

/** An answer's X (founder, 2026-12-28): crosses it out; crossed out, an arrow back brings it back. Its own
 *  button beside the answer, never inside it, so pressing it never picks. */
export function CrossOutButton({
  letter,
  crossed,
  onToggle,
}: {
  letter: string;
  crossed: boolean;
  onToggle(letter: string): void;
}) {
  return (
    <button
      type="button"
      className={styles.cross}
      aria-label={crossed ? `Restore choice ${letter}` : `Cross out choice ${letter}`}
      aria-pressed={crossed}
      onClick={(e) => {
        onToggle(letter);
        // A finger or a mouse lets go of the focus, so Enter is still the quiz's own key and does not
        // press this again. A press from the keyboard (detail 0) keeps it.
        if (e.detail > 0) e.currentTarget.blur();
      }}
    >
      <span className={styles.icon}>
        <CrossOutIcon state={crossed ? "on" : "off"} />
      </span>
      <span className={styles.tip} aria-hidden="true">
        {crossed ? "Undo" : "Cross out"}
      </span>
    </button>
  );
}
