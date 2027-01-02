"use client";

// Under the payment, for a student: sends it to the parent whose email they gave (lib/reserve/to-parent.ts).
import { useState } from "react";
import { sendToParent } from "@/app/(site)/reserve/actions";
import { RESERVE } from "@/lib/marketing/reserve-copy";

const W = RESERVE.toParent;

export default function SendToParent({ seat, email }: { seat: string; email: string }) {
  const [state, setState] = useState<"idle" | "busy" | "sent" | "many" | "failed">("idle");
  const send = async () => {
    if (state === "busy") return;
    setState("busy");
    setState(await sendToParent({ reservationId: seat }).catch(() => "failed" as const));
  };
  return (
    <div className="rs-to-parent">
      {state === "sent" || state === "many" ? null : (
        <button
          type="button"
          data-now
          className="btn"
          data-busy={state === "busy" || undefined}
          aria-disabled={state === "busy" || undefined}
          onClick={() => void send()}
        >
          <span className="lb">{W.button}</span>
        </button>
      )}
      <p className="rs-note" role="status">
        {state === "sent"
          ? W.sent.replace("{email}", email)
          : state === "many" || state === "failed"
            ? W[state]
            : null}
      </p>
    </div>
  );
}
