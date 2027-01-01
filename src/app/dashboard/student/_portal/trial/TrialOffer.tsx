"use client";

// The free-trial offer (founder, 2026-12-21: "just have the pricing page pop up as a smaller
// version"). It is the Pricing page's own Pro card (PlanCards), over a veil: from the bottom on a
// phone, in the middle on a wide screen. Its term bar picks monthly, 3 months or 12 months, its
// button goes straight to checkout, and under it one line says what is paid today (nothing) and
// what is charged on which day. Then one link to the Pricing page for the plans with a tutor
// (founder, 2026-12-22, after a row, a deck and a column of all the plans), and "Not now". Between them,
// a link the student sends a parent to pay on (/join/pay/[token]).
// A locked thing opens it too, with the reason above the card (`why`).
// A student who has had a plan before gets no free days (`hadPlan`), nor does one whose Pro comes from an outside
// tutor's code (`fromTutor`; founder, 2026-12-31): the same card, at its price.
// Words and numbers: words.ts and pricing-data.ts, from offer.ts. Escape, Not now or a press
// outside closes it (Sheet.tsx).
import { useMemo, useState } from "react";
import "@/components/site/deal/plan-colors.css";
import "@/components/site/deal/plan-cards.css";
import "@/components/site/deal/plan-world.css";
import PlanCards from "@/components/site/deal/PlanCards";
import { pricingData } from "@/components/site/deal/pricing-data";
import { fraunces } from "@/components/site/display-font";
import { hanken } from "@/components/site/hanken-font";
import { youngSerif } from "@/components/site/home/fonts";
import { useSendLink } from "@/components/parent/useSendStudentLink";
import { ROUTES } from "@/components/site/routes";
import { PRO_PLAN, PRO_TERMS } from "@/lib/marketing/offer";
import { seatWaitsLine } from "@/lib/plans/opening-words";
import { payLinkAction } from "@/lib/checkout/pay-link-action";
import { Sheet } from "./Sheet";
import styles from "./trial.module.css";
import {
  PRO_DEFAULT_TERM,
  PRO_WORDS,
  TRIAL_WORDS as W,
  chargeLine,
  payLine,
  type ProTerm,
} from "./words";

/** A student under 18 rarely pays: their parent does, on a page of their own that needs no account. */
function AskParent({ text }: { text: string }) {
  const { state, send } = useSendLink(payLinkAction, text);
  const said =
    state.kind === "copied"
      ? W.parentCopied
      : state.kind === "sent"
        ? W.parentSent
        : state.kind === "error"
          ? state.text
          : null;
  return (
    <>
      <button
        type="button"
        className={styles.parent}
        aria-busy={state.kind === "busy" || undefined}
        disabled={state.kind === "busy"}
        onClick={() => void send()}
      >
        {state.kind === "ready" ? W.parentReady : W.parent}
      </button>
      {said && (
        <p className={styles.charge} role="status">
          {said}
        </p>
      )}
    </>
  );
}

export default function TrialOffer({
  open,
  why,
  note = false,
  hadPlan = false,
  fromTutor = false,
  cohortOpens,
  onClose,
}: {
  open: boolean;
  /** A locked thing opened it: its reason is the heading, with one line under it. */
  why?: { title: string; say: string } | null;
  /** Only the reason, for a student who is sold nothing (portal/locks.ts, giverOf). */
  note?: boolean;
  /** They have had a plan before: Pro is paid from today, and no trial is named. */
  hadPlan?: boolean;
  /** Their Pro comes from an outside tutor's code: paid from today, with the day it renews, and no link for a parent,
   *  whose page asks nothing of theirs (join/pay). */
  fromTutor?: boolean;
  /** They hold a Cohort seat that has not opened yet: the day it does, and no offer of another. */
  cohortOpens?: { at: string | null; full?: true };
  onClose: () => void;
}) {
  const paysToday = hadPlan || fromTutor;
  const [term, setTerm] = useState<ProTerm>(PRO_DEFAULT_TERM);

  // the card and the day of the first payment are worked out when it opens, in the student's own
  // time zone; the card's button says what it starts
  const now = useMemo(() => new Date(), [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const cards = useMemo(() => {
    const { headline: _headline, ...all } = pricingData(now);
    if (paysToday) return all;
    return { ...all, self: all.self.map((p) => (p.id === PRO_PLAN.id ? { ...p, cta: W.go } : p)) };
  }, [now, paysToday]);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      titled="trial-title"
      className={note ? styles.note : undefined}
    >
      <h2 id="trial-title" className={why?.title ? styles.why : styles.sr}>
        {why?.title || (paysToday ? PRO_WORDS : W).title}
      </h2>
      {why?.say ? <p className={styles.say}>{why.say}</p> : null}
      {cohortOpens ? <p className={styles.say}>{seatWaitsLine(cohortOpens)}</p> : null}
      {!note && (
        <>
          <div
            className={`kp-plans ${styles.card} ${hanken.variable} ${youngSerif.variable} ${fraunces.variable}`}
          >
            <PlanCards
              {...cards}
              only={PRO_PLAN.id}
              start={{
                side: "self",
                plan: PRO_PLAN.id,
                term: PRO_TERMS.findIndex((t) => t.term === term),
              }}
              onTerm={(_plan, k) => setTerm(PRO_TERMS[k]?.term ?? PRO_DEFAULT_TERM)}
            />
          </div>
          <p className={styles.charge} aria-live="polite">
            {paysToday ? payLine(term, fromTutor ? now : undefined) : chargeLine(term, now)}
          </p>
          {!fromTutor && <AskParent text={(paysToday ? PRO_WORDS : W).parentText} />}
          {cohortOpens ? null : (
            <a className={styles.more} href={ROUTES.pricing}>
              {W.more}
            </a>
          )}
        </>
      )}
      <button type="button" className={note ? styles.parent : styles.later} onClick={onClose}>
        {note ? "Close" : W.later}
      </button>
    </Sheet>
  );
}
