"use client";

// Back from Stripe: the plan is on. One thing to do next, follow the student's work, and the way to the
// card and cancelling for a parent who never makes an account.
import { useActionState } from "react";
import { JoinFrame } from "@/components/portal-kit/JoinFrame";
import frame from "@/components/portal-kit/joinFrame.module.css";
import { kit } from "@/components/portal-kit/kit";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { sayDays } from "@/lib/dates/reader-day";
import { followAction, openCardAction } from "./actions";
import styles from "./pay.module.css";

export default function PayDone({
  token,
  paid,
  proof,
  payer,
  name,
  signedIn,
  connected,
  note,
  money,
  ended,
  unpaid,
  second,
}: {
  token: string;
  paid: string;
  /** The key of the link in the payer's email, carried along. */
  proof?: string | null;
  /** This is the one who paid. Anyone else with this address sees nothing of the payment. */
  payer: boolean;
  name: string;
  signedIn: boolean;
  /** This parent follows the student already: nothing to ask again. */
  connected?: boolean;
  /** The card had its free trial before: why it was charged. */
  note?: string | null;
  /** The plan is over, by itself or because the student has another one now. */
  ended?: boolean;
  /** What was paid and what comes next, its day a mark (parent-pay.ts, paidLine). */
  money?: string | null;
  /** That first payment was refused: the plan is not on, and the way on is another card. */
  unpaid?: boolean;
  /** The student had Pro already, so this plan was ended before it took anything (billing/two-pro.ts). */
  second?: boolean;
}) {
  const mounted = useMounted();
  const [problem, openCard, busy] = useActionState(openCardAction, null);
  const keys = (
    <>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="paid" value={paid} />
      {proof && <input type="hidden" name="k" value={proof} />}
    </>
  );
  const card = (look: string, words: string) => (
    <form action={openCard}>
      {keys}
      <button type="submit" className={look} aria-busy={busy || undefined} disabled={busy}>
        {words}
      </button>
    </form>
  );
  const said = problem && (
    <p className={styles.problem} role="alert">
      {problem.say}
    </p>
  );
  const notHere = !payer && (
    <p className={frame.meta}>
      If you paid, the link in our email to you opens the payment, your card and how to cancel.
    </p>
  );
  if (second)
    return (
      <JoinFrame title={`${name} already has Pro`}>
        <p>
          Their plan was paid for in another tab or by someone else, so this second plan was
          stopped. Nothing was charged for it.
        </p>
      </JoinFrame>
    );
  if (unpaid)
    return (
      <JoinFrame title="The payment didn’t go through">
        <p>
          This card or payment account already had a free trial, so the first payment was due today.{" "}
          {name} doesn’t have Pro yet.
        </p>
        {payer && <div className={frame.actions}>{card(kit.go, "Pay with another card")}</div>}
        {notHere}
        {said}
      </JoinFrame>
    );
  return (
    <JoinFrame title={ended ? `${name}’s Pro plan has ended` : `${name} has Pro`}>
      {note && <p>{note}</p>}
      {/* the day is the reader's own once the page is open; Central until then */}
      {money && <p>{sayDays(money, mounted ? undefined : "America/Chicago")}</p>}
      <p>
        {connected
          ? `${name}'s practice, scores and exams are in your portal.`
          : signedIn
            ? `Follow ${name}'s practice, scores and exams from your own portal. ${name} says yes first.`
            : `Make a parent account to follow ${name}'s practice, scores and exams. ${name} says yes first.`}
      </p>
      <div className={frame.actions}>
        <form action={followAction}>
          {keys}
          <button type="submit" className={kit.go}>
            {connected ? "Open the parent portal" : `Follow ${name}`}
          </button>
        </form>
        {payer && card(kit.quiet, "Card and cancelling")}
      </div>
      {notHere}
      {said}
    </JoinFrame>
  );
}
