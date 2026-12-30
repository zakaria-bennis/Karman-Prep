"use client";

// Settings' controls: the release switch for graded generated questions, and View as.
import { useTransition } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import settings from "@/app/dashboard/student/_portal/settings.module.css";
import { You } from "@/components/portal-kit/You";
import { actionSetImpersonation } from "../impersonation-actions";
import { setGradedRelease } from "../generated/actions";
import { Confirm, Toast, useAction } from "../_portal/client";
import { show } from "../_portal/ui";
import ui from "../_portal/admin.module.css";

/** His release switch for graded generated questions, with the count it releases. Both ways ask for
 *  a second press. Always shown, so it can be turned off even when the count did not load; "Turn on"
 *  waits for a count above 0. Sends the state he chose, never a flip. Ungraded generated questions
 *  never reach students, whatever it says. */
export function GradedRelease({ on, ready }: { on: boolean; ready: number | null }) {
  const { run, pending, said } = useAction();
  const target = !on;
  const flip = () =>
    run(async () => {
      const r = await setGradedRelease({ on: target });
      if (!r.ok) return r;
      return {
        ok: true,
        message: on ? "Graded questions are off." : "Graded questions are on for students.",
      };
    });
  return (
    <span className={ui.actions}>
      <Confirm
        sure={on ? "Turn them off?" : `Show ${show(ready ?? 0)} to students?`}
        disabled={pending || (!on && !ready)}
        onConfirm={flip}
      >
        {on ? "Turn off" : "Turn on"}
      </Confirm>
      <Toast said={said} />
    </span>
  );
}

/** The admin's own name, sign-in, support and deletion, as on every account (portal-kit/You.tsx). */
export function AdminYou() {
  return (
    <div className={`${settings.settings} ${lib.library}`} style={{ marginInline: 0 }}>
      <You />
    </div>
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
