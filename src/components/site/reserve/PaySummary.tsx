"use client";

// The left of the payment page (PayStage.tsx): what is being bought, the lines of the bill, a promotion code, and
// what it includes.
import { useState } from "react";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import type { PayStageProps } from "./PayStage";
import { money, type Bill } from "./payBill";

const W = RESERVE.payPage;

export default function PaySummary({
  p,
  bill,
  total,
  onCode,
  onRemove,
}: {
  p: PayStageProps;
  bill: Bill | null;
  total: string;
  /** Puts a promotion code on the purchase. False when Stripe does not take it. */
  onCode: (code: string) => Promise<boolean>;
  onRemove: () => void;
}) {
  const [coding, setCoding] = useState(false);
  const [code, setCode] = useState("");
  const [codeBad, setCodeBad] = useState("");
  const [applying, setApplying] = useState(false);
  const cut = bill && bill.discount > 0 ? bill : null;
  async function apply() {
    const typed = code.trim();
    if (!typed || applying) return;
    setApplying(true);
    setCodeBad("");
    const ok = await onCode(typed);
    setApplying(false);
    if (!ok) return setCodeBad(W.code.bad);
    setCoding(false);
    setCode("");
  }
  return (
    <aside className="co-sum" data-whole={p.whole || undefined}>
      {p.back ? (
        <a className="co-back" href={p.back}>
          {RESERVE.back}
        </a>
      ) : null}
      <h1>{p.title}</h1>
      <p className="co-price">
        <span className="num">{p.trial ? money(0) : p.amount}</span>
        {p.trial ? <span>{p.trial.today}</span> : p.per ? <span>{p.per}</span> : null}
      </p>
      {p.trial ? (
        <ol className="co-steps">
          {p.trial.steps.map((step) => (
            <li key={step.when}>
              <b>{step.when}</b>
              <span>{step.what}</span>
            </li>
          ))}
        </ol>
      ) : null}
      <div className="co-bill">
        <p>
          <span>{p.what}</span>
          <span className="num">{p.price}</span>
        </p>
        {p.off ? (
          <p>
            <span>{p.off.label}</span>
            <span className="num">{p.off.cut}</span>
          </p>
        ) : p.later ? (
          <>
            <p>
              <span>{W.deposit}</span>
              <span className="num">{p.amount}</span>
            </p>
            <p>
              <span>{p.later.label}</span>
              <span className="num">{p.later.each}</span>
            </p>
          </>
        ) : p.trial ? null : (
          <p>
            <span>{W.subtotal}</span>
            <span className="num">{bill ? money(bill.subtotal) : p.amount}</span>
          </p>
        )}
        {cut ? (
          <p className="co-cut">
            <span>
              <button
                type="button"
                className="co-tag"
                onClick={onRemove}
                aria-label={W.code.remove.replace("{code}", cut.code ?? "")}
              >
                {cut.code}
                <i aria-hidden="true" />
              </button>
              {cut.off ? <em>{W.code.off.replace("{percent}", String(cut.off))}</em> : null}
            </span>
            <span className="num">-{money(cut.discount)}</span>
          </p>
        ) : p.promo && coding ? (
          <form
            className="co-code"
            onSubmit={(e) => {
              e.preventDefault();
              void apply();
            }}
          >
            <input
              autoFocus
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setCodeBad("");
              }}
              aria-label={W.code.field}
              placeholder={W.code.field}
              aria-invalid={codeBad ? true : undefined}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              maxLength={40}
            />
            <button type="submit" data-busy={applying || undefined} disabled={!code.trim()}>
              {W.code.apply}
            </button>
          </form>
        ) : p.promo ? (
          <button type="button" className="co-add" onClick={() => setCoding(true)}>
            {W.code.add}
          </button>
        ) : null}
        {codeBad && !cut ? (
          <p className="rs-msg co-msg" role="alert">
            {codeBad}
          </p>
        ) : null}
        {p.later || cut || !p.per || p.trial ? (
          <p className="co-total">
            <span>{W.total}</span>
            <span className="num">{total}</span>
          </p>
        ) : null}
        {cut && p.per && bill?.next != null && bill.next !== bill.total ? (
          <p className="co-then">
            {W.code.then.replace("{amount}", money(bill.next)).replace("{per}", p.per)}
          </p>
        ) : null}
      </div>
      <ul className="co-incl">
        {p.includes.map((line) => (
          <li key={typeof line === "string" ? line : "extra"}>{line}</li>
        ))}
      </ul>
      {p.promise ? <p className="co-promise">{p.promise}</p> : null}
    </aside>
  );
}
