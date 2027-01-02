"use client";

// Settings' controls: the release switch for graded generated questions, and View as.
import { useId, useTransition } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import settings from "@/app/dashboard/student/_portal/settings.module.css";
import { kit } from "@/components/portal-kit/kit";
import { You } from "@/components/portal-kit/You";
import { actionSetImpersonation } from "../impersonation-actions";
import { settleNeed } from "../today-actions";
import { setGradedRelease } from "../generated/actions";
import { Confirm, Toast, useAction } from "../_portal/client";
import { Chip, Row, Rows, show } from "../_portal/ui";
import ui from "../_portal/admin.module.css";
import own from "./settings.module.css";

/** His release switch for graded generated questions, with the count it releases. Both ways ask for
 *  a second press. Always shown, so it can be turned off even when the count did not load; "Turn on"
 *  waits for a count above 0. Sends the state he chose, never a flip. Ungraded generated questions
 *  never reach students, whatever it says. */
export function GradedRelease({ on, ready }: { on: boolean; ready: number | null }) {
  const { run, pending, said } = useAction();
  const target = !on;
  const why = useId();
  const cannot = on || ready ? null : ready === 0 ? "None are ready yet" : "They were not counted";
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
    <span className={ui.actions} role="group" aria-describedby={cannot ? why : undefined}>
      {cannot && (
        <small id={why} className={ui.note}>
          {cannot}
        </small>
      )}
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

/** The emails that never went. What a press did is said here, since the row it was on leaves the list. */
export function FailedEmails({
  emails,
}: {
  emails: { id: string; title: string; why: string | null; at: string }[];
}) {
  const { run, pending, said } = useAction();
  return (
    <>
      {emails.length > 0 && (
        <Rows label="Emails that failed">
          {emails.map((e) => (
            <Row
              key={e.id}
              title={e.title}
              detail={e.why ?? undefined}
              end={
                <>
                  <Chip tone="bad">Failed</Chip>
                  {e.at}
                  <button
                    type="button"
                    className={kit.quiet}
                    disabled={pending}
                    aria-label={`Send again. ${e.title}`}
                    onClick={() =>
                      run(() =>
                        settleNeed({
                          id: `broken:email-${e.id}`,
                          title: e.title.slice(0, 200),
                          how: { do: "send-again", emailId: e.id },
                        })
                      )
                    }
                  >
                    Send again
                  </button>
                </>
              }
            />
          ))}
        </Rows>
      )}
      <Toast said={said} />
    </>
  );
}

/** The admin's own name, sign-in, support and deletion, as on every account (portal-kit/You.tsx). */
export function AdminYou() {
  return (
    <div className={`${settings.settings} ${lib.library} ${own.you}`}>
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
