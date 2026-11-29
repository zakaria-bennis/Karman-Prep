"use client";
/* The parent portal's "Send the link to my student": the same link as the plan-finder's last step. */
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Cta } from "@/components/portal";
import { FINDER_PARENT } from "@/app/onboarding/_steps/shared";
import { useSendStudentLink } from "./useSendStudentLink";

const W = FINDER_PARENT.plan;

export function InviteStudentButton() {
  const { state, send } = useSendStudentLink(W.message);
  const router = useRouter();
  // a new link shows in the list below as waiting
  useEffect(() => {
    if (state.kind !== "busy" && state.kind !== "idle" && state.kind !== "error") router.refresh();
  }, [state.kind, router]);
  return (
    <div className="kp-form">
      <div>
        <Cta onClick={() => void send()} disabled={state.kind === "busy"}>
          {state.kind === "busy" ? W.busy : W.send}
        </Cta>
      </div>
      {state.kind === "sent" || state.kind === "copied" || state.kind === "error" ? (
        <p className="kp-meta" role={state.kind === "error" ? "alert" : "status"}>
          {state.kind === "sent" ? W.shared : state.kind === "copied" ? W.sent : state.text}
        </p>
      ) : null}
      {state.kind === "ready" ? (
        <label className="kp-field">
          <span>{W.link}</span>
          <input
            className="kp-input"
            readOnly
            value={state.url}
            onFocus={(e) => e.currentTarget.select()}
          />
        </label>
      ) : null}
    </div>
  );
}
