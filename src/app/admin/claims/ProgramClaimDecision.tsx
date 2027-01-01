"use client";

// Approve or refuse a Cohort or Private guarantee claim (the action checks the admin role). Approving asks what
// the family chose, in a sheet that names them: it only records it. The refund is made in Stripe by hand, and a
// free seat or free sessions are given on the person's page. A refusal always carries its reason.
import { useState } from "react";
import {
  actionDecideGuaranteeClaim,
  actionFinishGuaranteeClaim,
} from "@/lib/guarantee/claim-actions";
// types only: the rules and their words stay on the server, and ProgramClaims.tsx hands over what is said here
import type { ClaimRemedy, ClaimResult } from "@/lib/guarantee/claim-rules";
import type { PromisePlan } from "@/lib/parent/promise";
import { Sheet, Toast, useAction } from "../_portal/client";
import ui from "../_portal/admin.module.css";

const emailed = (untold?: boolean) =>
  untold ? "The email did not go out: write to them." : "They were emailed.";

/** Under an approved claim whose free Pro did not go through: adds it, and then tells the family. */
export function AddMonths({ id, months }: { id: string; months: string }) {
  const { run, pending, said } = useAction();
  return (
    <span className={ui.actions}>
      <button
        type="button"
        className={ui.btn}
        disabled={pending}
        onClick={() =>
          run(async () => {
            const r = await actionFinishGuaranteeClaim({ id });
            return r.ok
              ? { ok: true, message: `Added: ${months}. ${emailed(r.untold)}` }
              : { ok: false, error: r.error ?? "That didn't save." };
          })
        }
      >
        Add {months}
      </button>
      <Toast said={said} />
    </span>
  );
}

export default function ProgramClaimDecision({
  id,
  who,
  plan,
  result,
  remedies,
  free,
  months,
}: {
  id: string;
  /** The student's name, for the confirmation. */
  who: string;
  plan: PromisePlan;
  result: ClaimResult;
  /** What the family may choose. */
  remedies: readonly ClaimRemedy[];
  /** "the next cohort free", "5 free sessions". */
  free: string;
  /** "one month of Pro". */
  months: string;
}) {
  const { run, pending, said } = useAction();
  const [reason, setReason] = useState("");
  const [asking, setAsking] = useState(false);
  const choice: Record<ClaimRemedy, [label: string, done: string]> = {
    refund: ["They chose money back", "Approved. Make the refund in Stripe."],
    free: [`They chose ${free}`, `Approved. Add ${free} on their page.`],
    "pro-months": [`Yes, add ${months}`, `Approved: ${months} added.`],
  };
  const decide = (
    d: { decision: "approved"; remedy: ClaimRemedy } | { decision: "refused" },
    message: string
  ) =>
    run(async () => {
      const r = await actionDecideGuaranteeClaim({
        id,
        ...d,
        ...(reason.trim() ? { reason } : {}),
      });
      return r.ok
        ? {
            ok: true,
            message: r.unadded
              ? `Approved, but ${months} could not be added. Add it under the claim.`
              : `${message} ${emailed(r.untold)}`,
          }
        : { ok: false, error: r.error ?? "That didn't save." };
    });
  return (
    <div className={ui.stack}>
      <label className={ui.field}>
        <span>
          Reason (needed to refuse). The student and their parent both read it: write &ldquo;the
          student&rsquo;s account&rdquo;, not &ldquo;your account&rdquo;
        </span>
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
          onClick={() => decide({ decision: "refused" }, "Refused, with the reason recorded.")}
        >
          Refuse
        </button>
        <Toast said={said} />
      </span>
      <Sheet open={asking} close={() => setAsking(false)} title="Confirm">
        <div className={ui.stack}>
          <p>
            {result === "higher"
              ? `Give ${who} ${months}? It starts when any Pro they pay for ends. If that Pro renews, move the payment in Stripe.`
              : `${who} chooses: ${result === "full" ? "the full price back" : "half the price back"}, or ${free}. Ask them first. This records it and emails them; the refund, or the free ${plan === "cohort" ? "seat" : "sessions"}, is yours to make.`}
          </p>
          <span className={ui.actions}>
            {remedies.map((remedy) => (
              <button
                key={remedy}
                type="button"
                className={ui.btn}
                onClick={() => {
                  setAsking(false);
                  decide({ decision: "approved", remedy }, choice[remedy][1]);
                }}
              >
                {choice[remedy][0]}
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
