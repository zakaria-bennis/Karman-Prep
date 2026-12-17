"use client";
// The upgrade prompt outside the portal (the portal has its Upgrade sheet): what every quiz path shows
// when a plan limit stops it (src/lib/assembler/plan-limit.ts: Free's 100 questions, or a skill whose
// questions left are level 7), and what the exam list shows for an exam beyond the plan. The same offer
// as the portal's Upgrade sheet (figures from offer.ts through src/lib/portal/locks.ts), laid out to sit
// on the quiz's own glass. Each plan's button goes straight to checkout.
import Link from "next/link";
import { useState } from "react";
import { FREE_QUESTIONS_MESSAGE, HARDEST_MESSAGE } from "@/lib/assembler/plan-limit";
import {
  checkoutHref,
  planCard,
  upgradeWords,
  type Locked,
  type Term,
  type UpgradeTo,
} from "@/lib/portal/locks";
import s from "./paywall.module.css";

/** The lock a server message stands for; a message it does not know is Free's question limit. */
function lockOf(text: string): { why: Locked; offers: UpgradeTo[]; extra: string } {
  if (text === HARDEST_MESSAGE) return { why: "hardest", offers: ["pro"], extra: "" };
  return {
    why: "questions",
    offers: ["pro", "practice"],
    extra: text === FREE_QUESTIONS_MESSAGE ? "" : text,
  };
}

export function UpgradePrompt({
  text = "",
  why,
  offers,
  back,
}: {
  /** A plan-limit message from the server. */
  text?: string;
  /** Or the lock itself, with the plans that open it. */
  why?: Locked;
  offers?: readonly UpgradeTo[];
  back?: { href: string; label: string };
}) {
  const [term, setTerm] = useState<Term>("month");
  const lock = why ? { why, offers: offers ?? ["pro"], extra: "" } : lockOf(text);
  // Pro first, as the lead
  const shown = (["pro", "practice"] as const).filter((to) => lock.offers.includes(to));
  const words = upgradeWords(lock.why, shown);
  return (
    <section role="alert" className={s.wall}>
      <h2>{words.title}</h2>
      <p className={s.say}>{[lock.extra, words.say].filter(Boolean).join(" ")}</p>
      <div className={s.term} role="radiogroup" aria-label="How to pay">
        {(["month", "quarter"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={term === t}
            onClick={() => setTerm(t)}
          >
            {t === "month" ? "Monthly" : "3 months"}
          </button>
        ))}
      </div>
      <ul className={s.plans}>
        {shown.map((to) => {
          const card = planCard(to, term);
          return (
            <li key={to} data-lead={to === "pro" || undefined}>
              <span>
                <b>{card.name}</b>
                <small>
                  {card.price} {card.per}
                </small>
              </span>
              <a
                className={s.buy}
                href={checkoutHref(to, term)}
                data-lead={to === "pro" || undefined}
              >
                Get {card.name}
              </a>
            </li>
          );
        })}
      </ul>
      {back && (
        <Link className={s.back} href={back.href}>
          {back.label}
        </Link>
      )}
    </section>
  );
}
