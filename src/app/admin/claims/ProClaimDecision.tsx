"use client";

// Approve or refuse a Pro guarantee claim (the action checks the admin role). Approving adds the free Pro
// (founder, 2026-12-27: a free month to try again, never money back) and asks once more, in a sheet
// that names the family. A refusal always carries its reason, which the family sees.
import { useState } from "react";
import { actionDecideProClaim } from "@/lib/pro-guarantee/actions";
import { PRO_FREE } from "@/lib/pro-guarantee/words";
import { Sheet, Toast, useAction } from "../_portal/client";
import ui from "../_portal/admin.module.css";

export default function ProClaimDecision({
  id,
  who,
}: {
  id: string;
  /** The student's name, for the confirmation. */
  who: string;
}) {
  const { run, pending, said } = useAction();
  const [reason, setReason] = useState("");
  const [asking, setAsking] = useState(false);
  const decide = (decision: "paid" | "refused", message: string) =>
    run(async () => {
      const r = await actionDecideProClaim({
        id,
        decision,
        ...(reason.trim() ? { reason } : {}),
      });
      return r.ok ? { ok: true, message } : { ok: false, error: r.error ?? "That didn't save." };
    });
  return (
    <div className={ui.stack}>
      <label className={ui.field}>
        <span>Reason (needed to refuse; the family sees it)</span>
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
          <p>
            Give {who} {PRO_FREE} of Pro? It starts today. If their Pro still renews, move its next
            payment in Stripe too, or the free time runs while they pay.
          </p>
          <span className={ui.actions}>
            <button
              type="button"
              className={ui.btn}
              onClick={() => {
                setAsking(false);
                decide("paid", `Approved: ${PRO_FREE} of Pro added.`);
              }}
            >
              Yes, add it
            </button>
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
