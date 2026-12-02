"use client";

// Tutor pay's controls: a tutor's rate, Approve all, and one session's Approve, Hold or Release.
// Each runs its action, says how it went in a toast, and refreshes the page's numbers.
import { useState } from "react";
import type { PayState } from "@/lib/tutor-pay/rules";
import { Toast, useAction } from "../_portal/client";
import ui from "../_portal/admin.module.css";
import {
  approveAllPay,
  approveSessionPay,
  holdSessionPay,
  releaseSessionPay,
  setTutorRate,
} from "./pay-actions";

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

export function ApproveAll({ tutorId, count }: { tutorId: string; count: number }) {
  const { run, pending, said } = useAction();
  return (
    <>
      <button
        type="button"
        className={ui.btn}
        data-kind="main"
        disabled={pending}
        onClick={() => run(() => approveAllPay({ tutorId }))}
      >
        {pending ? "Approving" : count === 1 ? "Approve 1" : `Approve all ${count}`}
      </button>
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
