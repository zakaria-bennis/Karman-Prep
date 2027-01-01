"use client";
// The upgrade prompt outside the portal (the portal has its Upgrade sheet): what every quiz path shows
// when a plan limit stops it (src/lib/assembler/plan-limit.ts: Free's 50 questions, or a skill whose
// questions left are level 7), and what the exam list shows for an exam beyond the plan. The same offer
// as the portal's Upgrade sheet: Pro, on the term the student picks (figures from offer.ts through
// src/lib/portal/locks.ts), laid out to sit on the quiz's own glass. Its button goes straight to
// checkout. A student whose school or tutor gives them Karman reads why it is locked, with nothing
// to buy.
import Link from "next/link";
import { useState } from "react";
import { HARDEST_MESSAGE, isFewQuestions, usedLimit } from "@/lib/assembler/plan-limit";
import type { PlanId } from "@/lib/plans/catalog";
import { seatWaitsLine } from "@/lib/plans/opening-words";
import {
  DEFAULT_TERM,
  TERM_CHOICES,
  checkoutHref,
  givenWords,
  proCard,
  upgradeWords,
  type Locked,
  type Term,
} from "@/lib/portal/locks";
import { useGiver } from "./given-by";
import s from "./paywall.module.css";

/** The lock a server message stands for; a message it does not know is Free's question limit. */
function lockOf(text: string): { why: Locked; extra: string; limit?: number } {
  if (text === HARDEST_MESSAGE) return { why: "hardest", extra: "" };
  if (isFewQuestions(text)) return { why: "plan", extra: text };
  const limit = usedLimit(text);
  return { why: "questions", extra: limit === undefined ? text : "", limit };
}

export function UpgradePrompt({
  text = "",
  why,
  planId = "free",
  cohortOpens,
  back,
}: {
  /** A plan-limit message from the server. */
  text?: string;
  /** Or the lock itself. */
  why?: Locked;
  /** The plan the student is on, which the exam lock's words depend on. */
  planId?: PlanId;
  /** They hold a Cohort seat that has not opened yet: the day it does. */
  cohortOpens?: { at: string | null; full?: true };
  back?: { href: string; label: string };
}) {
  const [term, setTerm] = useState<Term>(DEFAULT_TERM);
  const lock = why ? { why, extra: "", limit: undefined } : lockOf(text);
  const giver = useGiver();
  const words = giver
    ? givenWords(giver, lock.why, planId, lock.limit)
    : upgradeWords(lock.why, planId, lock.limit);
  const card = proCard(term);
  return (
    <section role="alert" className={s.wall}>
      <h2>{words.title}</h2>
      <p className={s.say}>{[lock.extra, words.say].filter(Boolean).join(" ")}</p>
      {cohortOpens && <p className={s.say}>{seatWaitsLine(cohortOpens)}</p>}
      {!giver && (
        <>
          <div className={s.term} role="radiogroup" aria-label="How to pay">
            {TERM_CHOICES.map((t) => (
              <button
                key={t.value}
                type="button"
                role="radio"
                aria-checked={term === t.value}
                onClick={() => setTerm(t.value)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <ul className={s.plans}>
            <li data-lead>
              <span>
                <b>{card.name}</b>
                <small>
                  {card.price} {card.per}
                </small>
              </span>
              <a className={s.buy} href={checkoutHref(term)} data-lead>
                Get {card.name}
              </a>
            </li>
          </ul>
        </>
      )}
      {back && (
        <Link className={s.back} href={back.href}>
          {back.label}
        </Link>
      )}
    </section>
  );
}
