// The one frame every step of a guided form stands in (the plan-finder, its account step and its waiting
// screen, the first test, the return from Google, the reserve welcome). It holds the question, its answers
// and its button together on one screen, a little above the middle, on every device (founder, 2026-12-27:
// "optically centered ... all the information is able to be viewed in one normal glance"). A step is never
// placed by itself: intake.css sizes the frame by the height of the screen, and
// tests/e2e/onboarding-fit.spec.ts opens every step on four screens and fails when one does not fit.
// No hooks: the server draws it too.
import type { ComponentProps, ReactNode } from "react";

export function StepFrame({
  progress,
  long = false,
  children,
  ...rest
}: {
  /** The progress bars, beside the logo. */
  progress?: ReactNode;
  /** A page to read rather than a step (the seat's last screen): it starts at the top and scrolls. */
  long?: boolean;
  children: ReactNode;
} & Pick<ComponentProps<"div">, "role" | "aria-label">) {
  return (
    <div className="ob" data-entry={long || undefined} {...rest}>
      {progress}
      <div className="ob-in">{children}</div>
    </div>
  );
}
