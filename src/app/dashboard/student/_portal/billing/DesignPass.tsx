"use client";

/*
 * Design B, "Pass": the plan as one piece of glass, read at a glance: its name large, the price, the
 * next payment, and the card drawn small beside it. Receipts sit underneath. Cancel plan is a full
 * width button at the end, and the cancel step opens as a sheet over the portal (from the bottom on
 * a phone), so the plan stays in view behind it.
 */
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useStill } from "@/lib/painting/useStill";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import lib from "../library.module.css";
import { Say } from "../settingsControls";
import styles from "../settings.module.css";
import { CardForm } from "./CardForm";
import { Note, Reasons } from "./CancelBits";
import { demoReceipt } from "./DesignRows";
import own from "./billing.module.css";
import { nextCents, type BillingDemo } from "./preview";
import { WORDS, dayOf, money } from "./words";

const RISE = { type: "spring", stiffness: 380, damping: 34, mass: 1 } as const;

export function DesignPass({ demo, dark }: { demo: BillingDemo; dark: boolean }) {
  const { view, said } = demo;
  const day = dayOf(demo.day);
  const card = view.card;

  return (
    <div className={own.stack}>
      <section className={`${own.glass} ${own.pass}`} aria-label={WORDS.plan}>
        <div className={own.passTop}>
          <h2 className={own.serif}>{PLAN_NAMES[view.planId]}</h2>
          <p className={own.price}>{view.price}</p>
        </div>
        <dl className={own.facts}>
          <div>
            <dt>{view.endsOn ? WORDS.endsShort : WORDS.next}</dt>
            <dd>
              {dayOf(view.endsOn ?? view.renewsOn ?? demo.day)}
              {!view.endsOn && <small>{money(nextCents(view))}</small>}
            </dd>
          </div>
          {card && (
            <div>
              <dt>{WORDS.card}</dt>
              <dd className={own.cardLine}>
                <Chip brand={card.brand} last4={card.last4} />
                <span className={own.cardText}>
                  {WORDS.cardName(card.brand, card.last4)}
                  <small>{WORDS.expires(card.expMonth, card.expYear)}</small>
                </span>
                {demo.step !== "card" && (
                  <button type="button" className={styles.soft} onClick={() => demo.open("card")}>
                    {WORDS.change}
                  </button>
                )}
              </dd>
            </div>
          )}
        </dl>
        {demo.step === "card" && (
          <CardForm
            dark={dark}
            onClose={() => demo.open("page")}
            onSave={() => {
              demo.open("page");
              demo.setSaid({ tone: "done", text: WORDS.cardSaved });
            }}
          />
        )}
        {view.endsOn && (
          <div className={own.keepBox}>
            <p>{WORDS.endsLine(day)}</p>
            <button
              type="button"
              className={styles.go}
              onClick={() => demo.keep(WORDS.doneKeep(day))}
            >
              {WORDS.keep}
            </button>
          </div>
        )}
      </section>
      {said && demo.step !== "cancel" && <Say tone={said.tone}>{said.text}</Say>}

      <section className={`${own.glass} ${own.ledger}`} aria-label={WORDS.receipts}>
        <h2 className={own.title}>{WORDS.receipts}</h2>
        <ul>
          {view.receipts.map((r) => (
            <li key={r.id}>
              <span>{dayOf(r.at)}</span>
              <b>{money(r.cents)}</b>
              <a href={r.url ?? "#receipt"} onClick={demoReceipt(demo)}>
                {WORDS.receipt}
              </a>
            </li>
          ))}
        </ul>
      </section>

      {!view.endsOn && (
        <button
          type="button"
          className={`${own.glass} ${own.wide}`}
          onClick={() => demo.open("cancel")}
        >
          {WORDS.cancelRow}
        </button>
      )}

      <CancelSheet demo={demo} day={day} />
    </div>
  );
}

/** The card, drawn small and flat: its brand and last four, no number. */
function Chip({ brand, last4 }: { brand: string; last4: string }) {
  return (
    <span className={own.chip} data-brand={brand} aria-hidden="true">
      <i />
      <b>{brand === "visa" ? "VISA" : brand.slice(0, 4).toUpperCase()}</b>
      <em>{last4}</em>
    </span>
  );
}

function CancelSheet({ demo, day }: { demo: BillingDemo; day: string }) {
  const still = useStill();
  const [shell, setShell] = useState<Element | null>(null);
  useEffect(() => setShell(document.querySelector(".kp-shell")), []);
  const open = demo.step === "cancel";
  useEffect(() => {
    if (!open) return;
    // caught first, so Escape closes only the sheet, not the Settings folder under it (Settings.tsx)
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      demo.keep(null);
    };
    window.addEventListener("keydown", key, { capture: true });
    return () => window.removeEventListener("keydown", key, { capture: true });
  }, [open, demo]);
  if (!shell) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className={own.sheetWrap}>
          <motion.div
            className={own.shade}
            onClick={() => demo.keep(null)}
            initial={still ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={still ? undefined : { opacity: 0 }}
            transition={{ duration: still ? 0 : 0.22 }}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sad-title"
            className={`${lib.library} ${styles.settings} ${own.sheet}`}
            initial={still ? false : { y: 48, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={still ? undefined : { y: 48, opacity: 0 }}
            transition={still ? { duration: 0 } : RISE}
          >
            <h2 id="sad-title" className={own.serif}>
              {WORDS.sadTitle}
            </h2>
            <p className={own.lead}>{WORDS.sadLine(day)}</p>
            <p className={own.askQ}>{WORDS.why}</p>
            <Reasons look="chips" value={demo.reason} onChange={demo.setReason} />
            <Note value={demo.note} onChange={demo.setNote} />
            {demo.said && <Say tone={demo.said.tone}>{demo.said.text}</Say>}
            <div className={own.sheetButtons}>
              <button type="button" className={styles.soft} onClick={() => demo.keep(null)}>
                {WORDS.keep}
              </button>
              <button
                type="button"
                className={styles.go}
                onClick={() => demo.cancel(WORDS.doneCancel(day), WORDS.pickFirst)}
              >
                {WORDS.confirm}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    shell
  );
}
