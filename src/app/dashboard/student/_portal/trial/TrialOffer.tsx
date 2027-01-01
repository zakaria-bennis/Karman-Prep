"use client";

// The free-trial offer (founder, 2026-12-21: "just have the pricing page pop up as a smaller
// version"). It is the Pricing page's own Pro card (PlanCards), over a veil: from the bottom on a
// phone, in the middle on a wide screen. Its term bar picks monthly, 3 months or 12 months, its
// button goes straight to checkout, and under it one line says what is paid today (nothing) and
// what is charged on which day. Then one link to the Pricing page for the plans with a tutor
// (founder, 2026-12-22, after a row, a deck and a column of all the plans), and "Not now". Between them,
// a link the student sends a parent to pay on (/join/pay/[token]).
// A locked thing opens it too, with the reason above the card (`why`).
// A student who has had a plan before gets no free days (`hadPlan`): the same card, at its price.
// Words and numbers: words.ts and pricing-data.ts, from offer.ts. Escape, Not now or a press
// outside closes it; focus stays inside while it is open and goes back where it was after.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import "@/components/site/deal/plan-colors.css";
import "@/components/site/deal/plan-cards.css";
import "@/components/site/deal/plan-world.css";
import PlanCards from "@/components/site/deal/PlanCards";
import { pricingData } from "@/components/site/deal/pricing-data";
import { fraunces, youngSerif } from "@/components/plans/plan-fonts";
import { hanken } from "@/components/site/hanken-font";
import { useSendLink } from "@/components/parent/useSendStudentLink";
import { ROUTES } from "@/components/site/routes";
import { PRO_PLAN, PRO_TERMS } from "@/lib/marketing/offer";
import { proUntilCohortLine } from "@/lib/plans/opening-words";
import { payLinkAction } from "@/lib/checkout/pay-link-action";
import { useStill } from "@/lib/painting/useStill";
import styles from "./trial.module.css";
import {
  PRO_DEFAULT_TERM,
  PRO_WORDS,
  TRIAL_WORDS as W,
  chargeLine,
  payLine,
  type ProTerm,
} from "./words";

const UP = { type: "spring", stiffness: 420, damping: 38, mass: 1 } as const;
const STILL = { duration: 0 } as const;

/** A student under 18 rarely pays: their parent does, on a page of their own that needs no account. */
function AskParent({ text, term }: { text: string; term: ProTerm }) {
  // the length picked here is the one the parent's page opens on
  const { state, send } = useSendLink(async () => {
    const made = await payLinkAction();
    return made.ok ? { ...made, path: `${made.path}?term=${term}` } : made;
  }, text);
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
  cohortOpens,
  onClose,
}: {
  open: boolean;
  /** A locked thing opened it: its reason is the heading, with one line under it. */
  why?: { title: string; say: string } | null;
  /** Only the reason, for a student who is sold nothing (one in a school's class). */
  note?: boolean;
  /** They have had a plan before: Pro is paid from today, and no trial is named. */
  hadPlan?: boolean;
  /** They hold a Cohort seat that has not opened yet: the day it does, and no offer of another. */
  cohortOpens?: { at: string | null; full?: true };
  onClose: () => void;
}) {
  const still = useStill();
  const [term, setTerm] = useState<ProTerm>(PRO_DEFAULT_TERM);
  const [phone, setPhone] = useState(false);
  const sheet = useRef<HTMLElement>(null);
  const back = useRef<Element | null>(null);

  useEffect(() => {
    const m = matchMedia("(max-width: 640px)");
    const set = () => setPhone(m.matches);
    set();
    m.addEventListener("change", set);
    return () => m.removeEventListener("change", set);
  }, []);

  useEffect(() => {
    if (!open) return;
    back.current = document.activeElement;
    sheet.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (e.key !== "Tab" || !sheet.current) return;
      const all = [
        ...sheet.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input[type="radio"]:checked'
        ),
      ];
      if (all.length === 0) return;
      const [head, tail] = [all[0], all[all.length - 1]];
      if (e.shiftKey && document.activeElement === head) {
        e.preventDefault();
        tail.focus();
      } else if (!e.shiftKey && document.activeElement === tail) {
        e.preventDefault();
        head.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      (back.current as HTMLElement | null)?.focus?.({ preventScroll: true });
    };
  }, [open, onClose]);

  // the card and the day of the first payment are worked out when it opens, in the student's own
  // time zone; the card's button says what it starts
  const now = useMemo(() => new Date(), [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const cards = useMemo(() => {
    const { headline: _headline, ...all } = pricingData(now);
    // a plan the waiting Cohort seat ends cannot reach its guarantee (pro-guarantee)
    const short = !!cohortOpens && term !== "year";
    const own = { ...(hadPlan ? {} : { cta: W.go }), ...(short ? { promise: undefined } : {}) };
    return { ...all, self: all.self.map((p) => (p.id === PRO_PLAN.id ? { ...p, ...own } : p)) };
  }, [now, hadPlan, cohortOpens, term]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={styles.veil}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={still ? STILL : { duration: 0.2 }}
          onClick={onClose}
        >
          <motion.section
            ref={sheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby="trial-title"
            tabIndex={-1}
            className={note ? `${styles.sheet} ${styles.note}` : styles.sheet}
            initial={still ? false : phone ? { y: "100%" } : { y: 28, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={still ? undefined : phone ? { y: "100%" } : { y: 16, opacity: 0, scale: 0.98 }}
            transition={still ? STILL : UP}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="trial-title" className={why?.title ? styles.why : styles.sr}>
              {why?.title || (hadPlan ? PRO_WORDS : W).title}
            </h2>
            {why?.say ? <p className={styles.say}>{why.say}</p> : null}
            {cohortOpens ? (
              <p className={styles.say}>{proUntilCohortLine(cohortOpens, null, term === "year")}</p>
            ) : null}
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
                  {hadPlan
                    ? payLine(term, !!cohortOpens)
                    : chargeLine(term, now, undefined, !!cohortOpens)}
                </p>
                <AskParent key={term} term={term} text={(hadPlan ? PRO_WORDS : W).parentText} />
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
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
