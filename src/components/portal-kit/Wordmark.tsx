// The word KARMAN at the head of every portal's rail: one component, so the five portals cannot
// drift apart. The lettering is the student shell's (`.brand` in shell.module.css). `whole` keeps the
// whole word on the closed rail, set small (parent, school, tutor, admin); without it the closed rail
// shows the student shell's own treatment.
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import mark from "./wordmark.module.css";

export function Wordmark({ whole = false }: { whole?: boolean }) {
  return (
    <span className={whole ? `${shell.brand} ${mark.whole}` : shell.brand} aria-label="Karman">
      K<i>arman</i>
    </span>
  );
}
