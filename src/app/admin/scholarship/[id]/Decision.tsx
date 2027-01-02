"use client";

// Deciding a scholarship claim, one step at a time: approve it (saying what was checked by hand when the
// automatic check did not pass) or reject it with a reason; then the refund in Stripe; then the rest by
// bank transfer, recorded here. A tie splits the award, so the share is said before he approves.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { kit } from "@/components/portal-kit/kit";
import { APPROVE_BLOCK_MESSAGES, type ApproveCheck } from "@/lib/scholarship/ranking";
import { op, usePress } from "../../_portal/opens";
import ui from "../../_portal/admin.module.css";
import {
  actionApproveScholarship,
  actionMarkScholarshipBonusPaid,
  actionPayScholarship,
  actionRejectScholarship,
  actionReopenScholarship,
  actionRerunScholarshipCheck,
} from "../actions";
import { LongLine, LongText } from "../../_portal/long";
import { useDraft, useFormDraft } from "../../_portal/draft";

type Result = { ok: true } | { ok: false; error: string };

interface Props {
  claimId: string;
  /** The fingerprint of the report on this page. */
  report: string;
  status: "submitted" | "approved" | "rejected" | "paid";
  verdict: "pass" | "warn" | "fail" | null;
  payoutStatus: string;
  payoutError: string | null;
  reviewReason: string | null;
  approveBlock: Exclude<ApproveCheck, { ok: true }>["reason"] | null;
  share: string;
  tiedWith: number;
  refund: string;
  bonus: string;
  refundId: string | null;
  transfer: { paidOn: string; reference: string } | null;
  paidAt: string | null;
}

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Chicago" });

export default function Decision(p: Props) {
  const router = useRouter();
  const { busy, problem, press } = usePress();
  const [said, setSaid] = useState<string | null>(null);
  // the same words as in this claim's row on Today
  const { words: note, change: setNote, letGo: noteSaved } = useDraft(`claim-note:${p.claimId}`);
  const {
    words: reason,
    change: setReason,
    letGo: reasonSaved,
  } = useDraft(`claim-reason:${p.claimId}`);
  const [rejecting, setRejecting] = useState(false);
  const [paymentId, setPaymentId] = useState("");
  const {
    form: sent,
    put,
    letGo: transferSaved,
  } = useFormDraft(`claim-transfer:${p.claimId}`, {
    paidOn: today(),
    reference: "",
  });
  const { paidOn, reference } = sent;

  const claimId = p.claimId;
  const go = (name: string, work: () => Promise<Result>, done: string, saved?: () => void) => {
    setSaid(null);
    return press(name, work, () => {
      saved?.();
      setSaid(done);
      setRejecting(false);
      router.refresh();
    });
  };
  const needsNote = p.verdict !== "pass";
  const refunded = p.status === "approved" && p.payoutStatus === "refunded";
  // once a refund was tried, money may have moved: the server refuses both from then on
  const canUndo = p.status === "approved" && p.payoutStatus === "none";
  const undo = (done: string) => go("undo", () => actionReopenScholarship({ claimId }), done);

  return (
    <div className={ui.stack}>
      {rejecting ? (
        <>
          <label className={ui.field}>
            <span>Why (the student sees this)</span>
            <LongText
              className={ui.textarea}
              rows={3}
              value={reason}
              most={2000}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <div className={op.buttons}>
            <button
              type="button"
              className={kit.danger}
              disabled={busy !== null || reason.trim().length < 3}
              onClick={() =>
                go(
                  "reject",
                  () => actionRejectScholarship({ claimId, reason }),
                  "Rejected.",
                  reasonSaved
                )
              }
            >
              Reject it
            </button>
            <button type="button" className={kit.quiet} onClick={() => setRejecting(false)}>
              Back
            </button>
          </div>
        </>
      ) : p.status === "submitted" ? (
        <>
          <p>
            {p.approveBlock
              ? APPROVE_BLOCK_MESSAGES[p.approveBlock]
              : p.tiedWith > 0
                ? `Tied with ${p.tiedWith} other ${p.tiedWith === 1 ? "student" : "students"}, so the award splits: ${p.share} for this one.`
                : `The top score in the class: ${p.share}.`}
          </p>
          {!p.approveBlock && (
            <label className={ui.field}>
              <span>{needsNote ? "What you checked by hand" : "Note, if you want one"}</span>
              <LongText
                className={ui.textarea}
                rows={2}
                value={note}
                most={2000}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
          )}
          <div className={op.buttons}>
            <button
              type="button"
              className={kit.go}
              disabled={Boolean(p.approveBlock) || (needsNote && note.trim().length < 3)}
              aria-busy={busy === "approve" || undefined}
              onClick={() =>
                go(
                  "approve",
                  () => actionApproveScholarship({ claimId, report: p.report, note }),
                  "Approved. The refund is next.",
                  noteSaved
                )
              }
            >
              Approve {p.share}
            </button>
            <button type="button" className={kit.quiet} onClick={() => setRejecting(true)}>
              Reject
            </button>
            <button
              type="button"
              className={kit.quiet}
              aria-busy={busy === "check" || undefined}
              onClick={() =>
                go("check", () => actionRerunScholarshipCheck({ claimId }), "The check ran again.")
              }
            >
              Check again
            </button>
          </div>
        </>
      ) : p.status === "approved" && !refunded ? (
        <>
          <p>
            Approved for {p.share}. First {p.refund} goes back to their card in Stripe (test mode
            only). Whatever is left you send by bank transfer.
          </p>
          {p.payoutError && <Say tone="problem">Last time: {p.payoutError}</Say>}
          <label className={ui.field}>
            <span>Stripe payment id, only if it is not found by itself</span>
            <input
              className={ui.input}
              value={paymentId}
              placeholder="pi_"
              autoComplete="off"
              onChange={(e) => setPaymentId(e.target.value.trim())}
            />
          </label>
          <div className={op.buttons}>
            <button
              type="button"
              className={kit.go}
              aria-busy={busy === "refund" || undefined}
              onClick={() =>
                go(
                  "refund",
                  () => actionPayScholarship({ claimId, paymentIntentId: paymentId }),
                  "Refunded in Stripe test mode."
                )
              }
            >
              Refund {p.refund}
            </button>
            {canUndo && (
              <>
                <button
                  type="button"
                  className={kit.quiet}
                  aria-busy={busy === "undo" || undefined}
                  onClick={() => undo("Approval undone.")}
                >
                  Undo the approval
                </button>
                <button type="button" className={kit.quiet} onClick={() => setRejecting(true)}>
                  Reject instead
                </button>
              </>
            )}
          </div>
        </>
      ) : refunded ? (
        <form
          className={ui.stack}
          onSubmit={(e) => {
            e.preventDefault();
            void go(
              "bonus",
              () => actionMarkScholarshipBonusPaid({ claimId, paidOn, reference }),
              "Recorded. The scholarship is paid.",
              transferSaved
            );
          }}
        >
          <p>
            {p.refund} is refunded. Send {p.bonus} to the parent by bank transfer, then write it
            down here.
          </p>
          <div className={op.fields}>
            <label className={ui.field}>
              <span>Day sent</span>
              <input
                className={ui.input}
                type="date"
                value={paidOn}
                max={today()}
                required
                onChange={(e) => put({ paidOn: e.target.value })}
              />
            </label>
            <label className={ui.field}>
              <span>Bank reference</span>
              <LongLine
                className={ui.input}
                value={reference}
                most={120}
                onChange={(e) => put({ reference: e.target.value })}
              />
            </label>
          </div>
          <div className={op.buttons}>
            <button
              className={kit.go}
              disabled={reference.trim().length < 2}
              aria-busy={busy === "bonus" || undefined}
            >
              I sent it
            </button>
          </div>
        </form>
      ) : p.status === "rejected" ? (
        <>
          <p>Rejected: {p.reviewReason}</p>
          <div className={op.buttons}>
            <button
              type="button"
              className={kit.quiet}
              aria-busy={busy === "undo" || undefined}
              onClick={() => undo("Rejection undone.")}
            >
              Undo the rejection
            </button>
          </div>
        </>
      ) : (
        <dl className={op.facts}>
          {(
            [
              ["Award", p.share],
              ["Refunded in Stripe", p.refundId ? `${p.refund}, ${p.refundId}` : "None needed"],
              [
                "Bank transfer",
                p.transfer
                  ? `${p.bonus} on ${p.transfer.paidOn}, ${p.transfer.reference}`
                  : "None needed",
              ],
              ["Paid", p.paidAt ?? "Not dated"],
            ] as const
          ).map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {problem ? <Say tone="problem">{problem}</Say> : said ? <Say tone="done">{said}</Say> : null}
    </div>
  );
}
