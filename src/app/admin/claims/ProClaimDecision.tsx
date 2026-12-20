"use client";

// Pay or refuse a Pro guarantee claim (the action checks the admin role). A refund is read from
// Stripe and sent back through Stripe; only when Stripe has nothing to read are the amount and the
// refund made by hand typed in. "More months" are added on Pay. Anything that pays asks once more
// in a sheet that names the family and the amount (founder, 2026-12-19: no refund by accident).
// A refusal always carries its reason, which the family sees.
import { useState } from "react";
import { actionDecideProClaim } from "@/lib/pro-guarantee/actions";
import { Sheet, Toast, useAction } from "../_portal/client";
import ui from "../_portal/admin.module.css";

const usd = (n: number) => `$${n.toFixed(2)}`;
const day = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

export default function ProClaimDecision({
  id,
  who,
  remedy,
  months,
  auto,
}: {
  id: string;
  /** The student's name, for the confirmation. */
  who: string;
  remedy: "refund" | "pro-months";
  /** How many free months of Pro a "more months" claim adds. */
  months: number;
  /** What Stripe says a refund sends back; null when the amount is entered by hand. */
  auto: { amount: number; payments: { day: string; paid: number; back: number }[] } | null;
}) {
  const { run, pending, said } = useAction();
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [reason, setReason] = useState("");
  const [asking, setAsking] = useState(false);
  const byHand = remedy === "refund" && !auto;
  const pay = () => {
    setAsking(false);
    run(async () => {
      const r = await actionDecideProClaim({
        id,
        decision: "paid",
        ...(byHand ? { amount: Number(amount), reference } : {}),
        // the figure that was on the screen: the server refuses if Stripe now says another
        ...(remedy === "refund" && auto ? { confirmed: auto.amount } : {}),
        ...(reason.trim() ? { reason } : {}),
      });
      return r.ok
        ? {
            ok: true,
            message:
              remedy !== "refund" ? "Paid: months added." : auto ? "Refunded." : "Marked paid.",
          }
        : { ok: false, error: r.error ?? "That didn't save." };
    });
  };
  const refuse = () =>
    run(async () => {
      const r = await actionDecideProClaim({ id, decision: "refused", reason });
      return r.ok
        ? { ok: true, message: "Refused, with the reason recorded." }
        : { ok: false, error: r.error ?? "That didn't save." };
    });
  const label =
    remedy !== "refund" ? "Pay: add the months" : auto ? `Refund ${usd(auto.amount)}` : "Mark paid";
  return (
    <div className={ui.stack}>
      {remedy === "refund" && auto && (
        <div className={ui.note}>
          <p>From Stripe, the Pro payments that cover the 90 days:</p>
          <ul>
            {auto.payments.map((p) => (
              <li key={p.day + p.paid}>
                {day(p.day)}: paid {usd(p.paid)},{" "}
                {p.back > 0 ? `${usd(p.back)} back` : "already refunded"}
              </li>
            ))}
          </ul>
        </div>
      )}
      {byHand && (
        <>
          <p className={ui.note}>
            Stripe has no Pro payment we could read for this student. Refund in Stripe by hand, then
            enter the amount and the refund id here.
          </p>
          <label className={ui.field}>
            <span>Amount refunded in Stripe</span>
            <input
              className={ui.textarea}
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          <label className={ui.field}>
            <span>Stripe refund id</span>
            <input
              className={ui.textarea}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </label>
        </>
      )}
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
        <button
          type="button"
          className={ui.btn}
          disabled={pending || (byHand && (!(Number(amount) > 0) || !reference.trim()))}
          onClick={() => setAsking(true)}
        >
          {label}
        </button>
        <button
          type="button"
          className={ui.btn}
          data-kind="danger"
          disabled={pending || reason.trim().length < 3}
          onClick={refuse}
        >
          Refuse
        </button>
        <Toast said={said} />
      </span>
      <Sheet open={asking} close={() => setAsking(false)} title="Confirm">
        <div className={ui.stack}>
          {remedy === "refund" && auto && (
            <p>
              Send {usd(auto.amount)} back to {who}&rsquo;s card? This is real money. It also ends
              their Pro plan, and it cannot be undone here.
            </p>
          )}
          {byHand && (
            <p>
              Mark {who}&rsquo;s claim as paid, with {usd(Number(amount) || 0)} already refunded in
              Stripe? This sends no money. It records the refund you made.
            </p>
          )}
          {remedy !== "refund" && (
            <p>
              Add {months} free months of Pro for {who}? They start today.
            </p>
          )}
          <span className={ui.actions}>
            <button type="button" className={ui.btn} onClick={pay}>
              {remedy !== "refund"
                ? "Yes, add them"
                : auto
                  ? `Yes, refund ${usd(auto.amount)}`
                  : "Yes, mark paid"}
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
