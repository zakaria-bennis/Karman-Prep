// The words laid on a picture of the portal on the For tutors page (audience.css, "au-note"): what Karman has
// already done there, with a check mark, and the one thing left to the tutor.
import type { ReactNode } from "react";

/** A check mark on its own, without a circle round it. */
export function Check() {
  return (
    <svg className="au-check" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M3.5 10.8l4.300 4.300 8.700-10" />
    </svg>
  );
}

/** Where on its picture a note stands. */
export type NoteAt = "letter" | "homework" | "send" | "tools";

export function Note({ at, children }: { at: NoteAt; children: ReactNode }) {
  return (
    <span className="au-note" data-at={at}>
      {(at === "letter" || at === "homework") && <Check />}
      {children}
    </span>
  );
}
