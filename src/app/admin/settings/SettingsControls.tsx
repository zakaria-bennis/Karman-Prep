"use client";

// Settings' controls: the release switch for graded generated questions, and View as.
import { useTransition } from "react";
import { actionSetImpersonation } from "../impersonation-actions";
import { setGradedRelease } from "../generated/actions";
import { Confirm, Toast, useAction } from "../_portal/client";
import { show } from "../_portal/ui";
import ui from "../_portal/admin.module.css";

/** His release switch for graded generated questions, with the count it releases. Both ways ask for
 *  a second press. Ungraded generated questions never reach students, whatever it says. */
export function GradedRelease({ on, ready }: { on: boolean; ready: number }) {
  const { run, pending, said } = useAction();
  const flip = () =>
    run(async () => {
      const r = await setGradedRelease({ on: !on });
      if (!r.ok) return r;
      return {
        ok: true,
        message: on ? "Graded questions are off." : "Graded questions are on for students.",
      };
    });
  return (
    <span className={ui.actions}>
      <Confirm
        sure={on ? "Turn them off?" : `Show ${show(ready)} to students?`}
        disabled={pending || (!on && ready === 0)}
        onConfirm={flip}
      >
        {on ? "Turn off" : "Turn on"}
      </Confirm>
      <Toast said={said} />
    </span>
  );
}

export function ViewAs() {
  const [pending, start] = useTransition();
  return (
    <div className={ui.actions}>
      {(["student", "parent", "tutor"] as const).map((r) => (
        <button
          key={r}
          type="button"
          className={ui.btn}
          data-kind="small"
          disabled={pending}
          onClick={() => start(() => actionSetImpersonation(r))}
        >
          {r === "student" ? "A student" : r === "parent" ? "A parent" : "A tutor"}
        </button>
      ))}
    </div>
  );
}
