"use client";

// Pay or refuse a Pro guarantee claim (the action checks the admin role). A refund is made by hand in
// Stripe first; here its amount and Stripe refund id are recorded. "More months" are added on Pay.
// A refusal always carries its reason, which the family sees.
import { useState } from "react";
import { actionDecideProClaim } from "@/lib/pro-guarantee/actions";
import { Toast, useAction } from "../_portal/client";
import ui from "../_portal/admin.module.css";

export default function ProClaimDecision({
  id,
  remedy,
  cap,
}: {
  id: string;
  remedy: "refund" | "pro-months";
  /** The most a refund can be, in dollars. */
  cap: number;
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
        ...(remedy === "refund" ? { amount: Number(amount), reference } : {}),
        ...(reason.trim() ? { reason } : {}),
      });
      return r.ok
        ? { ok: true, message: remedy === "refund" ? "Marked paid." : "Paid: months added." }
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
      {remedy === "refund" && (
        <>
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
            pending || (remedy === "refund" && (!(Number(amount) >= 0) || !amount || !reference))
          }
          onClick={pay}
        >
          {remedy === "refund" ? "Mark paid" : "Pay: add the months"}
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
