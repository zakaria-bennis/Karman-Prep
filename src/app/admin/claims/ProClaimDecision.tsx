"use client";

// Approve or refuse a Pro guarantee claim (the action checks the admin role). Approving adds the free Pro
// (founder, 2026-12-27: a free month to try again, never money back) and asks once more, in a sheet
// that names the family. A refusal always carries its reason, which the family sees.
import { useState } from "react";
import { actionDecideProClaim } from "@/lib/pro-guarantee/actions";
import { PRO_GUARANTEE_EARLIER as EARLIER } from "@/lib/marketing/offer";
import type { Remedy } from "@/lib/pro-guarantee/rules";
import { PRO_FREE, sayDay } from "@/lib/pro-guarantee/words";
import { Sheet, Toast, useAction } from "../_portal/client";
import ui from "../_portal/admin.module.css";

export default function ProClaimDecision({
  id,
  who,
  earlier = false,
  paid = null,
}: {
  id: string;
  /** The student's name, for the confirmation. */
  who: string;
  /** They started under the earlier rules: the family chooses money back or the free months. */
  earlier?: boolean;
  /** The Pro they pay for now: the day it is paid through, in words, and whether it then renews. */
  paid?: { through: string; renews: boolean } | null;
}) {
  const { run, pending, said } = useAction();
  const [reason, setReason] = useState("");
  const [asking, setAsking] = useState(false);
  const decide = (decision: "paid" | "refused", message: string, remedy?: Remedy) =>
    run(async () => {
      const r = await actionDecideProClaim({
        id,
        decision,
        ...(reason.trim() ? { reason } : {}),
        ...(remedy ? { remedy } : {}),
      });
      const told = r.untold ? "The email did not go out: write to them." : "They were emailed.";
      return r.ok
        ? { ok: true, message: `${message} ${told}` }
        : { ok: false, error: r.error ?? "That didn't save." };
    });
  return (
    <div className={ui.stack}>
      <label className={ui.field}>
        <span>Reason (needed to refuse; it is emailed to the student)</span>
        <textarea
          className={ui.textarea}
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </label>
      <span className={ui.actions}>
        <button type="button" className={ui.btn} disabled={pending} onClick={() => setAsking(true)}>
          Approve
        </button>
        <button
          type="button"
          className={ui.btn}
          data-kind="danger"
          disabled={pending || reason.trim().length < 3}
          onClick={() => decide("refused", "Refused, with the reason recorded.")}
        >
          Refuse
        </button>
        <Toast said={said} />
      </span>
      <Sheet open={asking} close={() => setAsking(false)} title="Confirm">
        <div className={ui.stack}>
          {earlier ? (
            <p>
              {who} started before {sayDay(EARLIER.until)}, so the earlier rules stand: they choose
              their Pro payments for those days back, or {EARLIER.freeProMonths} free months. Ask
              them first. A refund is made by you, in Stripe; this only records it.
            </p>
          ) : (
            <p>
              Give {who} {PRO_FREE} of Pro?
            </p>
          )}
          <p>
            {paid
              ? `Their Pro is paid through ${paid.through}, so the free time starts then.`
              : "They pay for no Pro now, so the free time starts today."}
            {paid?.renews
              ? ` It renews that day: move that payment in Stripe to ${earlier ? `${EARLIER.freeProMonths} months` : "a month"} later, or they pay for the free time.`
              : ""}
          </p>
          <span className={ui.actions}>
            {(earlier
              ? ([
                  [
                    "pro-months",
                    `They chose ${EARLIER.freeProMonths} months`,
                    "Approved: free Pro added.",
                  ],
                  ["refund", "They chose money back", "Approved. Make the refund in Stripe."],
                ] as const)
              : ([[undefined, "Yes, add it", `Approved: ${PRO_FREE} of Pro added.`]] as const)
            ).map(([remedy, label, message]) => (
              <button
                key={label}
                type="button"
                className={ui.btn}
                onClick={() => {
                  setAsking(false);
                  decide("paid", message, remedy);
                }}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              className={ui.btn}
              data-kind="small"
              onClick={() => setAsking(false)}
            >
              Cancel
            </button>
          </span>
        </div>
      </Sheet>
    </div>
  );
}
