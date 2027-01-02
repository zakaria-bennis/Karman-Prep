// The payment is made (founder, 2026-11-25: straight to a screen that says so, with one way on).
// Shown by the payment page the moment Stripe confirms, and again whenever that page is opened for a
// seat already paid. "Get started" opens the seat's own page (/reserve/welcome). A bank payment is the
// one case that cannot be "paid" yet: it says the seat is held and when the family hears from us, and
// its one way on is the family's portal.
// A renewing plan (/checkout/pay) gets a welcome instead of a receipt card (founder, 2026-11-28):
// fireworks over the landscape, the fox, a word of congratulation and the plan's own line. A private
// package gets the same welcome: a tutor is matched next, and sessions are booked in the portal.
// Words: reserve-copy.ts (payPage.paid). Styles: styles/pay.css. The fox and the confetti: private.css.
import type { ReactNode } from "react";
import { Fox } from "@/components/portal/Fox";
import FoxCheer, { Confetti } from "@/components/site/private/FoxCheer";
import Fireworks from "./Fireworks";
import Unpaid from "./Unpaid";
import { ROUTES } from "@/components/site/routes";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { PORTAL_LINK } from "@/lib/marketing/site-words";

const W = RESERVE.payPage.paid;

export interface PaidProps {
  state: "paid" | "clearing";
  /** The student's first name. */
  name: string;
  /** A plan, not a seat: its name, the congratulation, its own line, and what is said when it was
   *  paid from a bank (the plan is on at once; the payment takes a few days to arrive). */
  welcome?: {
    plan: string;
    cheer: string;
    line: string;
    clearing: string;
  };
  /** "The 9-week cohort for the March 6 SAT" */
  what: string;
  /** What was paid today: "$995". */
  amount: string;
  /** A deposit: the whole price, and the payments still to come. */
  price?: string;
  later?: { label: string; each: string } | null;
  /** "A1B2C3D4". A plan has none to show. */
  reference?: string;
  /** Where the confirmation went. Left out when this page cannot promise one. */
  email?: string;
  /** The seat's own page, or the portal. */
  next: string;
  /** A package that ended the student's Pro plan: the line saying so. */
  ended?: string | null;
  /** A plan that began with free days: nothing was charged, and when the first payment comes. */
  note?: ReactNode;
  /** Said instead of the welcome, on the receipt's own card: nothing was given, and why (notices.ts). */
  instead?: string | null;
  /** A package paid after its SAT day began: a plain receipt (what, paid today, where the details
   *  went) in place of the welcome, saying nothing about hours, which count once the next SAT date is
   *  set (founder, 2026-12-08). Existing words only until his own for this case. */
  late?: boolean;
}

export default function Paid({
  state,
  name,
  welcome,
  what,
  amount,
  price,
  later,
  reference,
  email,
  next,
  ended,
  note,
  instead,
  late,
}: PaidProps) {
  const say = (t: string) => t.replace("{name}", name).replace("{email}", email ?? "");
  const paid = state === "paid";
  if (instead)
    return (
      <div className="gq-card pp-paid" role="status">
        <p className="pp-sent">{instead}</p>
        <a className="btn pp-go" href={next} suppressHydrationWarning>
          <span className="lb">{RESERVE.next}</span>
        </a>
      </div>
    );
  if (late)
    return (
      <div className="gq-card pp-paid" role="status">
        <h1>{what}</h1>
        <dl className="pp-bill">
          <div className="pp-total">
            <dt>{W.amount}</dt>
            <dd className="num">{amount}</dd>
          </div>
        </dl>
        {email ? <p className="pp-sent">{say(W.sent)}</p> : null}
        <a className="btn pp-go" href={next} suppressHydrationWarning>
          <span className="lb">{W.button}</span>
        </a>
      </div>
    );
  if (welcome)
    return (
      <>
        <Fireworks />
        <div className="pw" role="status">
          <div className="pw-fox" aria-hidden="true">
            <Fox size={128} />
          </div>
          <p className="pw-badge">
            <b>{welcome.plan}</b>
          </p>
          <p className="pw-cheer">{welcome.cheer}</p>
          <h1 className="pw-title">
            {welcome.line.split(" ").map((w, i) => (
              <span key={i} style={{ animationDelay: `${0.7 + i * 0.09}s` }}>
                {w}
                {/* a real space, so the title is read aloud as words */}
                {"\u00a0"}
              </span>
            ))}
          </h1>
          <Unpaid paid />
          {paid ? null : <p className="pw-paid">{welcome.clearing}</p>}
          {note ? <p className="pw-paid">{note}</p> : null}
          {ended ? <p className="pw-paid">{ended}</p> : null}
          <a className="btn pw-go" href={next} suppressHydrationWarning>
            <span className="lb">{W.button}</span>
          </a>
        </div>
      </>
    );
  return (
    <div className="gq-card pp-paid" role="status">
      {paid ? <Confetti /> : null}
      <FoxCheer />
      <h1>{say(paid ? W.title : W.clearingTitle)}</h1>
      <Unpaid paid />
      <dl className="pp-bill">
        <div>
          <dt>{what}</dt>
          <dd className="num">{paid ? (price ?? amount) : ""}</dd>
        </div>
        {paid ? (
          <div className="pp-total">
            <dt>{W.amount}</dt>
            <dd className="num">{amount}</dd>
          </div>
        ) : null}
        {later ? (
          <div>
            <dt>{later.label}</dt>
            <dd className="num">{later.each}</dd>
          </div>
        ) : null}
        {reference ? (
          <div>
            <dt>{W.reference}</dt>
            <dd className="num">{reference}</dd>
          </div>
        ) : null}
      </dl>
      {email ? <p className="pp-sent">{say(paid ? W.sent : W.clearingText)}</p> : null}
      {/* paid: on to the seat's own page. Held while the bank sends it: the seat's page only opens once
          paid, so the one way on is the family's own portal (the email brings the seat's link) */}
      {paid ? (
        <a className="btn pp-go" href={next} suppressHydrationWarning>
          <span className="lb">{W.button}</span>
        </a>
      ) : (
        <a className="btn pp-go" href={ROUTES.portal}>
          <span className="lb">{PORTAL_LINK}</span>
        </a>
      )}
    </div>
  );
}
