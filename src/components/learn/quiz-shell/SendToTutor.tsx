"use client";
// "Send to tutor" (founder, 2026-12-18): only Cohort and Private students see it, and only at the
// foot of the explanation, once the question is answered and explained. A question the student
// works out by reading the explanation never reaches the tutor. It replaces "Flag for my tutor",
// which sat in the More menu and could be sent before the student had tried.
import { RaiseHandIcon } from "./icons";
import styles from "./tutor.module.css";

export function SendToTutor({
  sent,
  onSend,
  onUndo,
}: {
  sent: boolean;
  onSend(): void;
  onUndo(): void;
}) {
  return (
    <div className={styles.ask} data-sent={sent || undefined}>
      <p className={styles.words}>
        <span className={styles.lead}>{sent ? "Sent to your tutor" : "Still unclear?"}</span>
        <span className={styles.sub}>
          {sent
            ? "They will go over it in your next session."
            : "Send it to your tutor to go over in your next session."}
        </span>
      </p>
      <button
        type="button"
        className={styles.button}
        aria-pressed={sent}
        onClick={sent ? onUndo : onSend}
      >
        {!sent && <RaiseHandIcon state="off" size={18} />}
        <span>{sent ? "Undo" : "Send to tutor"}</span>
      </button>
      <span role="status" className={styles.srOnly}>
        {sent ? "Sent to your tutor" : ""}
      </span>
    </div>
  );
}
