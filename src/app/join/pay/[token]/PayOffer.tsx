"use client";

// The offer a parent reads before paying (page.tsx beside it), in the order they decide: what Pro
// includes, the guarantee, then the free days and the price. The one button stays in reach at the foot of
// the screen on every page length, and submits a plain form, so it works before the page's scripts do.
import { motion } from "framer-motion";
import { startTransition, useActionState, useState } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import {
  ONE_TRIAL,
  TRIAL_WORDS,
  afterLine,
  renewLine,
  trialSteps,
} from "@/app/dashboard/student/_portal/trial/words";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { LinkFrame } from "@/components/portal-kit/JoinFrame";
import { glass, kit } from "@/components/portal-kit/kit";
import { KarmanLogo } from "@/components/shared/KarmanLogo";
import { BilledNote } from "@/components/site/deal/BilledNote";
import type { PriceTerm } from "@/components/site/deal/pricing-data";
import { useStill } from "@/lib/painting/useStill";
import { PRO_DEFAULT_TERM, PRO_TRIAL, formatPrice, type ProTerm } from "@/lib/marketing/offer";
import { startPayAction } from "./actions";
import styles from "./pay.module.css";

export interface OfferTerm {
  term: ProTerm;
  label: string;
  /** "$66", "a month", "billed $199 every 3 months". */
  price: string;
  unit: string;
  note: string;
  total: string;
  byMonth?: PriceTerm["byMonth"];
  more: string;
  /** What one payment is, in dollars. */
  due: number;
}

export interface OfferProps {
  token: string;
  name: string;
  plan: string;
  includes: string[];
  /** Null where the plan ends before the guarantee could be reached. */
  guarantee: { line: string; remedy: string; href: string } | null;
  /** The student's Cohort seat waits to open: what becomes of a renewing plan then, and of the 12 months. */
  seat?: { renews: string; year: string } | null;
  /** The student has Pro from a tutor or a school: what paying adds to it. */
  given?: string | null;
  terms: OfferTerm[];
  /** The length picked before coming here. */
  first?: ProTerm;
  /** Connected to this student already: the plan is in their own account. */
  connected?: boolean;
  /** 0 once the student has had a plan before: the first payment is today. */
  trialDays: number;
  /** The server's moment, so both draw the same days until the browser's own zone is known. */
  now: string;
  legal: { href: string; label: string }[];
}

const TICK = (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <path d="M7.600 12.300l3 3 5.800-6.200" />
  </svg>
);

export default function PayOffer({
  token,
  name,
  plan,
  includes,
  guarantee,
  seat,
  given,
  terms,
  first,
  connected,
  trialDays,
  now,
  legal,
}: OfferProps) {
  const still = useStill();
  const mounted = useMounted();
  const [term, setTerm] = useState<ProTerm>(first ?? PRO_DEFAULT_TERM);
  const [problem, pay, busy] = useActionState(startPayAction, null);
  const pick = terms.find((t) => t.term === term) ?? terms[0];
  // the day of the first payment is the parent's own once the page is open; Central until then
  const steps = trialSteps(term, new Date(now), mounted ? undefined : "America/Chicago", !!seat);
  const free = trialDays > 0;

  return (
    <LinkFrame>
      <main className={styles.page}>
        <header className={styles.head}>
          <a href="/" aria-label="Karman Prep">
            <KarmanLogo tone="portal" className={styles.logo} />
          </a>
        </header>

        <section className={`${glass} ${styles.piece}`} aria-labelledby="pay-title">
          <h1 id="pay-title">
            {plan} for {name}
          </h1>
          {given && <p>{given}</p>}
          <ul className={styles.includes}>
            {includes.map((line) => (
              <li key={line}>
                {TICK}
                {line}
              </li>
            ))}
          </ul>
        </section>

        {/* a Cohort seat ends this plan before the guarantee's days are done; the 12 months run on */}
        {guarantee && (!seat || term === "year") && (
          <section className={`${glass} ${styles.piece}`} aria-labelledby="pay-guarantee">
            <h2 id="pay-guarantee">Guarantee</h2>
            <p className={styles.promise}>{guarantee.line}</p>
            <p>{guarantee.remedy}</p>
            <a className={styles.link} href={guarantee.href} target="_blank" rel="noreferrer">
              What it asks for
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
              </svg>
            </a>
          </section>
        )}

        <section className={`${glass} ${styles.piece}`} aria-labelledby="pay-price">
          <h2 id="pay-price">{free ? `${PRO_TRIAL.days} days free` : "Price"}</h2>
          <fieldset className={`${lib.pager} ${styles.terms}`}>
            <legend className={styles.unseen}>How to pay</legend>
            {terms.map((t) => (
              <label key={t.term} data-on={t.term === term || undefined}>
                <input
                  type="radio"
                  name="term"
                  form="pay"
                  value={t.term}
                  checked={t.term === term}
                  onChange={() => {
                    setTerm(t.term);
                    // kept in the address, so Back from the payment opens on it again
                    window.history.replaceState(null, "", `?term=${t.term}`);
                  }}
                />
                {t.term === term && (
                  <motion.span
                    layoutId="pay-term"
                    className={lib.lens}
                    transition={
                      still ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 34 }
                    }
                  />
                )}
                <span>{t.label}</span>
              </label>
            ))}
          </fieldset>
          <div className={styles.price} aria-live="polite">
            <p>
              <b>{pick.price}</b> {pick.unit}
            </p>
            <p>
              <BilledNote t={pick} unseen={styles.unseen} />
            </p>
          </div>
          {seat && <p>{term === "year" ? seat.year : seat.renews}</p>}
          {free ? (
            <ol className={styles.steps}>
              {steps.map((s) => (
                <li key={s.when}>
                  <b>{s.when}</b>
                  <span>{s.what}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p>{pick.more}</p>
          )}
          <p>
            {renewLine(term, { byLink: !connected, free, seat: !!seat }).replace(
              "{amount}",
              formatPrice(pick.due)
            )}
          </p>
        </section>

        <form
          id="pay"
          action={pay}
          // sent by hand once the page is live: React empties a form it has sent, and after an answer that said no the
          // length went back to the first one while the page still showed the one picked (2027-01-01)
          onSubmit={(e) => {
            e.preventDefault();
            const sent = new FormData(e.currentTarget);
            sent.set("term", term);
            startTransition(() => pay(sent));
          }}
          className={`${glass} ${styles.bar}`}
        >
          <input type="hidden" name="token" value={token} />
          <p>
            <b>{free ? "$0" : formatPrice(pick.due)}</b> {TRIAL_WORDS.today}
          </p>
          <button type="submit" className={kit.go} aria-busy={busy || undefined} disabled={busy}>
            {free ? "Start the free trial" : `Pay ${formatPrice(pick.due)}`}
          </button>
          {/* the button can be pressed before the lengths are on the screen: what it starts is said here too */}
          <p className={styles.after}>
            {afterLine(term, free ? steps.at(-1)!.when : null, !!seat)}
            {free && ` ${ONE_TRIAL.under.replace("{amount}", formatPrice(pick.due))}`}
          </p>
          {problem && (
            <p className={styles.problem} role="alert">
              {problem.say}
            </p>
          )}
        </form>

        <footer className={styles.legal}>
          {legal.map((l) => (
            <a key={l.href} href={l.href} target="_blank" rel="noreferrer">
              {l.label}
            </a>
          ))}
        </footer>
      </main>
    </LinkFrame>
  );
}
