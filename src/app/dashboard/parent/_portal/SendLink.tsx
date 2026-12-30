"use client";

// The button that sends a student a link, on Home and on Account. Only so many links work at once and a new
// one cancels the oldest (student-invite-model.ts), so with that many waiting it says so and asks first.
import { useState } from "react";
import { useSendStudentLink } from "@/components/parent/useSendStudentLink";
import { FINDER_PARENT } from "@/app/onboarding/_steps/shared";
import { STUDENT_INVITE_LIMITS } from "@/lib/parent/student-invite-model";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { kit } from "@/components/portal-kit/kit";
import { useParent } from "./context";
import styles from "./styles";

const W = FINDER_PARENT.plan;

export function SendLink({ label = W.send, className }: { label?: string; className: string }) {
  const { data, refresh } = useParent();
  const { state, send } = useSendStudentLink(W.message);
  const [sure, setSure] = useState(false);
  const waiting = data.invites.filter((i) => i.status === "waiting").length;
  // a link made but not sent yet is sent again, not made again: it cancels nothing
  const cancels = waiting >= STUDENT_INVITE_LIMITS.open && state.kind !== "ready";
  const go = () => {
    setSure(false);
    void send().then(refresh);
  };
  return (
    <>
      {sure ? (
        <div className={styles.sure} role="alert">
          <Say>{waiting} links are waiting. A new one cancels the oldest.</Say>
          <button type="button" className={kit.quiet} onClick={() => setSure(false)}>
            Keep them
          </button>
          <button type="button" className={kit.go} onClick={go}>
            Send a new one
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={className}
          aria-busy={state.kind === "busy" || undefined}
          data-now
          disabled={state.kind === "busy"}
          onClick={() => (cancels ? setSure(true) : go())}
        >
          {label}
        </button>
      )}
      {(state.kind === "sent" || state.kind === "copied") && (
        <Say tone="done">{state.kind === "sent" ? W.shared : W.sent}</Say>
      )}
      {state.kind === "error" && <Say tone="problem">{state.text}</Say>}
      {state.kind === "ready" && (
        <input
          className={styles.input}
          readOnly
          aria-label={W.link}
          value={state.url}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
    </>
  );
}
