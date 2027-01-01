"use client";

// Tutor pay's controls: whether pay waits for approval, a tutor's rate, Approve all, and one session's Approve, Hold or Release.
// Each runs its action, says how it went in a toast, and refreshes the page's numbers.
import { useState } from "react";
import type { PayState } from "@/lib/tutor-pay/rules";
import { Confirm, Toast, useAction } from "../_portal/client";
import ui from "../_portal/admin.module.css";
import {
  approveAllPay,
  approveSessionPay,
  holdSessionPay,
  releaseSessionPay,
  setPayApproval,
  setTutorRate,
} from "./pay-actions";

/** Whether pay waits for his approval. Turning it off lets tutors pay out without him, so it asks
 *  for a second press; turning it back on does not. */
export function ApprovalSetting({ on, ready }: { on: boolean; ready: string | null }) {
  const { run, pending, said } = useAction();
  return (
    <span className={ui.actions}>
      <small>{on ? "Waits for your approval" : "No approval needed"}</small>
      {on ? (
        <Confirm
          sure={ready ? `Turn off, and let ${ready} go out?` : "Turn off?"}
          disabled={pending}
          onConfirm={() => run(() => setPayApproval({ on: false }))}
        >
          Turn off
        </Confirm>
      ) : (
        <button
          type="button"
          className={ui.btn}
          data-kind="small"
          disabled={pending}
          onClick={() => run(() => setPayApproval({ on: true }))}
        >
          Turn on
        </button>
      )}
      <Toast said={said} />
    </span>
  );
}

export function RateEditor({ tutorId, rate }: { tutorId: string; rate: number | null }) {
  const [text, setText] = useState(rate === null ? "" : String(rate));
  const { run, pending, said } = useAction();
  const typed = text.trim() === "" ? NaN : Number(text);
  return (
    <form
      className={ui.actions}
      onSubmit={(e) => {
        e.preventDefault();
        run(() => setTutorRate({ tutorId, rate: typed }));
      }}
    >
      <label className={ui.field} style={{ flex: "1 1 120px", maxWidth: 180 }}>
        <span>Dollars an hour</span>
        <input
          className={ui.input}
          inputMode="decimal"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Dollars an hour"
        />
      </label>
      <button
        type="submit"
        className={ui.btn}
        data-kind="small"
        disabled={pending || Number.isNaN(typed) || typed === rate}
        style={{ alignSelf: "end" }}
      >
        {pending ? "Saving" : "Save rate"}
      </button>
      <Toast said={said} />
    </form>
  );
}

/** Every ready session of one tutor at once: money the tutor can then send to themselves, so it asks first. */
export function ApproveAll({
  tutorId,
  count,
  amount,
}: {
  tutorId: string;
  count: number;
  /** What they come to, in words: "$275". */
  amount: string;
}) {
  const { run, pending, said } = useAction();
  return (
    <>
      <Confirm
        sure={`Approve ${amount}?`}
        disabled={pending}
        kind="main"
        onConfirm={() => run(() => approveAllPay({ tutorId }))}
      >
        {pending ? "Approving" : count === 1 ? "Approve 1" : `Approve all ${count}`}
      </Confirm>
      <Toast said={said} />
    </>
  );
}

/** What can be done to one session's pay, by where it stands. Nothing once the money is moving. */
export function SessionPay({ sessionId, state }: { sessionId: string; state: PayState }) {
  const { run, pending, said } = useAction();
  if (state !== "ready" && state !== "approved" && state !== "held") return null;
  const press = (label: string, fn: () => ReturnType<typeof approveSessionPay>) => (
    <button
      type="button"
      className={ui.btn}
      data-kind="small"
      disabled={pending}
      onClick={() => run(fn)}
    >
      {label}
    </button>
  );
  return (
    <>
      {state === "ready" && press("Approve", () => approveSessionPay({ sessionId }))}
      {state === "held"
        ? press("Release", () => releaseSessionPay({ sessionId }))
        : press("Hold", () => holdSessionPay({ sessionId }))}
      <Toast said={said} />
    </>
  );
}
