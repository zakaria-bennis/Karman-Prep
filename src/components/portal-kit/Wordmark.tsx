// The word KARMAN at the head of every portal's rail: one component, so the five portals cannot
// drift apart. The lettering is the student shell's (`.brand` in shell.module.css). The brand is the
// whole word "Karman", never a lone K (founder, 2026-11-25); the rail is always open (2026-12-02).
import shell from "@/app/dashboard/student/_portal/shell.module.css";

export function Wordmark() {
  return (
    <span className={shell.brand} aria-label="Karman">
      K<i>arman</i>
    </span>
  );
}
