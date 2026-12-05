"use client";

/*
 * Design A, "Rows": billing as more Settings rows, the way every other folder reads. Plan, Card and
 * Receipts are groups of their own, and Cancel plan is a plain row at the end. The cancel step
 * takes the folder's place (it slides in, as a folder does) and Keep my plan brings the rows back.
 * The old view leaves at once, so the pane is never empty between the two.
 */
import { AnimatePresence, motion } from "framer-motion";
import { useStill } from "@/lib/painting/useStill";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import { Group, Row, Say } from "../settingsControls";
import styles from "../settings.module.css";
import { CardForm } from "./CardForm";
import { Note, Reasons } from "./CancelBits";
import own from "./billing.module.css";
import type { BillingDemo } from "./preview";
import { WORDS, dayOf } from "./words";

const SLIDE = { type: "spring", stiffness: 460, damping: 36, mass: 1 } as const;

export function DesignRows({ demo, dark }: { demo: BillingDemo; dark: boolean }) {
  const still = useStill();
  const { view, said } = demo;
  const day = dayOf(demo.day);
  const card = view.card;

  return (
    <AnimatePresence initial={false}>
      {demo.step === "cancel" ? (
        <motion.div
          key="cancel"
          className={own.stack}
          initial={still ? false : { x: 36, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={still ? { duration: 0 } : SLIDE}
        >
          <Group>
            <div className={own.sad}>
              <h2 className={own.serif}>{WORDS.sadTitle}</h2>
              <p>{WORDS.sadLine(day)}</p>
            </div>
          </Group>
          <Group title={WORDS.why}>
            <Reasons look="list" value={demo.reason} onChange={demo.setReason} />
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
          </Group>
        </motion.div>
      ) : (
        <motion.div
          key="page"
          className={own.stack}
          initial={still ? false : { x: -36, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={still ? { duration: 0 } : SLIDE}
        >
          <Group title={WORDS.plan}>
            <Row name={PLAN_NAMES[view.planId]} note={view.price ?? undefined} />
            {view.endsOn ? (
              <Row
                name={WORDS.endsShort}
                value={dayOf(view.endsOn)}
                below={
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
                }
              />
            ) : (
              <Row name={WORDS.next} value={view.renewsOn ? dayOf(view.renewsOn) : undefined} />
            )}
          </Group>
          {said && <Say tone={said.tone}>{said.text}</Say>}

          {card && (
            <Group title={WORDS.card}>
              <Row
                name={WORDS.cardName(card.brand, card.last4)}
                note={WORDS.expires(card.expMonth, card.expYear)}
                below={
                  demo.step === "card" ? (
                    <CardForm
                      dark={dark}
                      onClose={() => demo.open("page")}
                      onSave={() => {
                        demo.open("page");
                        demo.setSaid({ tone: "done", text: WORDS.cardSaved });
                      }}
                    />
                  ) : undefined
                }
              >
                {demo.step !== "card" && (
                  <button type="button" className={styles.soft} onClick={() => demo.open("card")}>
                    {WORDS.change}
                  </button>
                )}
              </Row>
            </Group>
          )}

          <Group title={WORDS.receipts}>
            {view.receipts.map((r) => (
              <Row key={r.id} name={dayOf(r.at)} note={WORDS.paid(r.cents)}>
                <a className={styles.soft} href={r.url ?? "#receipt"} onClick={demoReceipt(demo)}>
                  {WORDS.receipt}
                </a>
              </Row>
            ))}
          </Group>

          {!view.endsOn && (
            <Group>
              <Row name={WORDS.cancelRow}>
                <button type="button" className={styles.soft} onClick={() => demo.open("cancel")}>
                  {WORDS.cancel}
                </button>
              </Row>
            </Group>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** On the design page a receipt link only says where it would go. */
export const demoReceipt = (demo: BillingDemo) => (e: { preventDefault: () => void }) => {
  e.preventDefault();
  demo.setSaid({ tone: "note", text: "On a real account this opens Stripe's receipt." });
};
