"use client";

/*
 * Design C, "Timeline": billing read as time. One line runs down the glass: the next payment at the
 * top (with the card it will use), then every payment made, each with its receipt. Cancelling opens
 * right under the next payment, and that point turns into the end of the plan while the student
 * decides, so they see exactly what changes before they confirm.
 */
import { AnimatePresence, motion } from "framer-motion";
import { useStill } from "@/lib/painting/useStill";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import { Say } from "../settingsControls";
import styles from "../settings.module.css";
import { CardForm } from "./CardForm";
import { Note, Reasons } from "./CancelBits";
import { demoReceipt } from "./DesignRows";
import own from "./billing.module.css";
import { nextCents, type BillingDemo } from "./preview";
import { WORDS, dayOf } from "./words";

const OPEN = { type: "spring", stiffness: 420, damping: 38, mass: 1 } as const;

export function DesignTimeline({ demo, dark }: { demo: BillingDemo; dark: boolean }) {
  const still = useStill();
  const { view, said } = demo;
  const day = dayOf(demo.day);
  const card = view.card;
  const asking = demo.step === "cancel";
  /* while the student decides, the top of the line already shows the end */
  const ends = !!view.endsOn || asking;
  const move = still ? { duration: 0 } : OPEN;

  return (
    <div className={own.stack}>
      <section className={`${own.glass} ${own.time}`} aria-label={WORDS.plan}>
        <header className={own.timeTop}>
          <h2 className={own.serif}>{PLAN_NAMES[view.planId]}</h2>
          <span>{view.price}</span>
        </header>

        <ol className={own.line}>
          <motion.li layout={!still} transition={move} data-kind={ends ? "end" : "next"}>
            <i aria-hidden="true" />
            <div>
              <b>{dayOf(view.endsOn ?? view.renewsOn ?? demo.day)}</b>
              <span>
                {ends ? `${WORDS.endsShort}. ${WORDS.noMore}` : WORDS.nextPaid(nextCents(view))}
              </span>
              {card && !ends && (
                <div className={own.useCard}>
                  <p>
                    {WORDS.cardName(card.brand, card.last4)}
                    <small>{WORDS.expires(card.expMonth, card.expYear)}</small>
                  </p>
                  {demo.step !== "card" && (
                    <button type="button" className={styles.soft} onClick={() => demo.open("card")}>
                      {WORDS.change}
                    </button>
                  )}
                </div>
              )}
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
            </div>
          </motion.li>

          <AnimatePresence initial={false}>
            {asking && (
              <motion.li
                key="ask"
                className={own.ask}
                data-kind="ask"
                initial={still ? false : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={still ? undefined : { opacity: 0, height: 0 }}
                transition={move}
              >
                <div className={own.askIn}>
                  <h3 className={own.serif}>{WORDS.sadTitle}</h3>
                  <p className={own.lead}>{WORDS.sadLine(day)}</p>
                  <p className={own.askQ}>{WORDS.why}</p>
                  <Reasons look="tiles" value={demo.reason} onChange={demo.setReason} />
                  <Note value={demo.note} onChange={demo.setNote} />
                  {said && <Say tone={said.tone}>{said.text}</Say>}
                  <div className={styles.pair}>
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
                </div>
              </motion.li>
            )}
          </AnimatePresence>

          {view.receipts.map((r) => (
            <motion.li key={r.id} layout={!still} transition={move} data-kind="paid">
              <i aria-hidden="true" />
              <div className={own.paidRow}>
                <p>
                  <b>{dayOf(r.at)}</b>
                  <span>{WORDS.paid(r.cents)}</span>
                </p>
                <a className={styles.soft} href={r.url ?? "#receipt"} onClick={demoReceipt(demo)}>
                  {WORDS.receipt}
                </a>
              </div>
            </motion.li>
          ))}
        </ol>
      </section>
      {said && !asking && <Say tone={said.tone}>{said.text}</Say>}

      {!view.endsOn && !asking && (
        <button
          type="button"
          className={`${own.glass} ${own.wide}`}
          onClick={() => demo.open("cancel")}
        >
          {WORDS.cancelRow}
        </button>
      )}
    </div>
  );
}
