"use client";

// Pay or refuse a Pro guarantee claim (the action checks the admin role). A refund is read from
// Stripe and sent back through Stripe on one press; only when Stripe has nothing to read are the
// amount and the refund made by hand typed in. "More months" are added on Pay.
// A refusal always carries its reason, which the family sees.
import { useState } from "react";
import { actionDecideProClaim } from "@/lib/pro-guarantee/actions";
import { Toast, useAction } from "../_portal/client";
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
  remedy,
  cap,
  auto,
}: {
  id: string;
  remedy: "refund" | "pro-months";
  /** The most a refund can be, in dollars. */
  cap: number;
  /** What Stripe says a refund sends back; null when the amount is entered by hand. */
  auto: {
    amount: number;
    payments: { day: string; paid: number; back: number }[];
    capped: boolean;
  } | null;
}) {
  const { run, pending, said } = useAction();
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [reason, setReason] = useState("");
  const pay = () =>
    run(async () => {
      const r = await actionDecideProClaim({
        id,
        decision: "paid",
        ...(remedy === "refund" && !auto ? { amount: Number(amount), reference } : {}),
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
  const refuse = () =>
    run(async () => {
      const r = await actionDecideProClaim({ id, decision: "refused", reason });
      return r.ok
        ? { ok: true, message: "Refused, with the reason recorded." }
        : { ok: false, error: r.error ?? "That didn't save." };
    });
  return (
    <div className={ui.stack}>
      {remedy === "refund" && auto && (
        <div className={ui.note}>
          <p>From Stripe, the Pro payments that cover the 90 days:</p>
          <ul>
            {auto.payments.map((p) => (
              <li key={p.day + p.paid}>
                {day(p.day)}: paid {usd(p.paid)},{" "}
                {p.back > 0 ? `${usd(p.back)} back` : "not needed"}
              </li>
            ))}
          </ul>
          <p>
            Refund sends {usd(auto.amount)} back to the card and ends their Pro plan.
            {auto.capped ? ` The most a refund can be is ${usd(cap)}.` : ""}
          </p>
        </div>
      )}
      {remedy === "refund" && !auto && (
        <>
          <p className={ui.note}>
            Stripe has no Pro payment we could read for this student. Refund in Stripe by hand, then
            enter the amount and the refund id here.
          </p>
          <label className={ui.field}>
            <span>Amount refunded in Stripe (up to ${cap})</span>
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
          disabled={
            pending ||
            (remedy === "refund" && !auto && (!(Number(amount) >= 0) || !amount || !reference))
          }
          onClick={pay}
        >
          {remedy !== "refund"
            ? "Pay: add the months"
            : auto
              ? `Refund ${usd(auto.amount)}`
              : "Mark paid"}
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
    </div>
  );
}
