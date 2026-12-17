"use client";

/*
 * Karman's own billing page for a renewing plan (founder, 2026-12-05; design A, "Rows"), in place of
 * Stripe's hosted page: the plan and its next payment or last day, the card, the receipts, change
 * the card, cancel with a reason, and keep the plan after all. Billing reads as more Settings rows.
 * The cancel step takes the folder's place (it slides in, as a folder does) and Keep my plan brings
 * the rows back. The slide moves the content only: it is never hidden, so a slide that never runs
 * (reduced motion, a slow phone, a test browser) still shows the whole page. Every action is the
 * server's (src/lib/portal/billing-actions.ts), which acts only for whoever pays for the plan. A
 * plan someone else pays for (a parent) shows its name and dates and one line, nothing more. The
 * paying parent gets these same rows in the parent portal, for each child (`child`). On the design
 * page (no real account) a made-up Practice plan moves through the same steps and nothing reaches
 * Stripe.
 */
import { motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useStill } from "@/lib/painting/useStill";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import {
  actionBillingDetails,
  actionCancelPlan,
  actionKeepPlan,
} from "@/lib/portal/billing-actions";
import {
  OTHER_PAYS,
  PARENT_PAYS,
  planPrice,
  type BillingView,
  type CancelReason,
} from "@/lib/portal/billing-model";
import kit from "@/components/portal-kit/kit.module.css";
import { Group, Row, Say } from "../settingsControls";
import styles from "../settings.module.css";
import type { CardSaved } from "@/lib/portal/billing-actions";
import { CardForm } from "./CardForm";
import { PlanChange } from "./PlanChange";
import { Note, Reasons } from "./CancelBits";
import own from "./billing.module.css";
import { WORDS, dayOf } from "./words";

const SLIDE = { type: "spring", stiffness: 460, damping: 36, mass: 1 } as const;

/** The design page's made-up plan: Practice by the month, renewing on January 4. */
const STAND_IN: BillingView = {
  planId: "practice",
  term: "month",
  price: planPrice("practice", "month"),
  status: "active",
  renewsOn: "2027-01-04T12:00:00Z",
  endsOn: null,
  card: { brand: "visa", last4: "4242", expMonth: 8, expYear: 2028 },
  receipts: [],
  trouble: false,
  dueCents: null,
  dueInvoice: null,
  payer: true,
};

type Said = { tone: "done" | "problem" | "note"; text: ReactNode } | null;

export function OwnBilling({
  child,
  real,
  dark,
  fallback,
  want,
  onChanged,
}: {
  /** The connected student whose plan it is, in the parent portal; unset on the student's own. */
  child?: string;
  real: boolean;
  dark: boolean;
  /** The plain Plan card: shown while the billing loads, and when there is none to show. */
  fallback: ReactNode;
  /** A plan picked on the pricing page, offered as a change of this one. */
  want?: "practice" | "pro" | null;
  /** Called once the plan changed (Practice to Pro), so the rest of Settings reads it again. */
  onChanged?: () => void;
}) {
  const still = useStill();
  const [view, setView] = useState<BillingView | null>(real ? null : STAND_IN);
  const [step, setStep] = useState<"page" | "cancel" | "card">("page");
  const [reason, setReason] = useState<CancelReason | null>(null);
  const [note, setNote] = useState("");
  const [said, setSaid] = useState<Said>(null);
  const [busy, setBusy] = useState(false);
  // a second tap before the screen redraws still finds the first one under way
  const inFlight = useRef(false);
  // the page shows still on arrival; only a change of step slides
  const moved = useRef(false);
  // read again once the plan changes
  const [reads, setReads] = useState(0);
  // every action names the child when the paying parent acts from the parent portal
  const as = child ? { child } : {};

  useEffect(() => {
    if (!real) return;
    let live = true;
    actionBillingDetails(child ? { child } : {})
      .then((r) => {
        if (!live) return;
        if (r.ok) setView(r.view);
        else setSaid({ tone: "problem", text: r.error });
      })
      .catch(() => live && setSaid({ tone: "problem", text: WORDS.trouble }));
    return () => {
      live = false;
    };
  }, [real, reads, child]);

  if (!view)
    return (
      <>
        {fallback}
        {said && <Say tone={said.tone}>{said.text}</Say>}
      </>
    );

  // the last day of paid time: the set end, else the day the next payment would be taken
  const day = dayOf(view.endsOn ?? view.renewsOn ?? new Date().toISOString());
  const open = (next: typeof step) => {
    moved.current = true;
    setSaid(null);
    setStep(next);
  };
  const back = () => {
    setReason(null);
    setNote("");
    open("page");
  };

  /** Ends the plan at the close of its paid time. One tap at a time: the button waits. */
  const cancel = async () => {
    if (inFlight.current) return;
    if (!reason) return setSaid({ tone: "problem", text: WORDS.pickFirst });
    inFlight.current = true;
    setBusy(true);
    try {
      const r = real
        ? await actionCancelPlan({ reason, ...(note.trim() ? { note } : {}), ...as }).catch(
            () => null
          )
        : { ok: true as const, endsOn: view.renewsOn };
      if (!r?.ok) return setSaid({ tone: "problem", text: r?.error ?? WORDS.failed });
      const ends = r.endsOn ?? view.renewsOn;
      setView({ ...view, renewsOn: null, endsOn: ends });
      back();
      setSaid({ tone: "done", text: WORDS.doneCancel(ends ? dayOf(ends) : day) });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  /** A plan set to end renews again as before. */
  const keep = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const r = real
        ? await actionKeepPlan(as).catch(() => null)
        : { ok: true as const, renewsOn: view.endsOn, switchOn: null };
      if (!r?.ok) return setSaid({ tone: "problem", text: r?.error ?? WORDS.failed });
      const renews = r.renewsOn ?? view.endsOn;
      setView({ ...view, renewsOn: renews, endsOn: null });
      // a switch to Practice set before the cancel is back: the change rows read it again
      if (r.switchOn) setReads((n) => n + 1);
      setSaid({
        tone: "done",
        text: r.switchOn
          ? WORDS.doneKeepSwitch(dayOf(r.switchOn))
          : WORDS.doneKeep(renews ? dayOf(renews) : day),
      });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  /** A card was saved: show what Stripe says now, and what happened to any payment owed. */
  const afterSave = (saved: CardSaved) => {
    const owed = saved.owed;
    setView({
      ...view,
      card: saved.card ?? view.card,
      status: owed ? "past_due" : saved.due === "paid" ? "active" : view.status,
      dueCents: owed?.cents ?? null,
      dueInvoice: owed?.invoiceId ?? null,
    });
    open("page");
    const asked = view.dueCents ?? 0;
    setSaid(
      saved.due === "declined"
        ? { tone: "problem", text: WORDS.dueDeclined(asked) }
        : saved.due === "unknown"
          ? { tone: "problem", text: WORDS.dueUnknown(asked) }
          : saved.due === "confirm"
            ? {
                tone: "problem",
                text: saved.approveUrl ? (
                  <>
                    {WORDS.dueConfirm(asked)}{" "}
                    <a href={saved.approveUrl} target="_blank" rel="noreferrer">
                      {WORDS.approve}
                    </a>
                  </>
                ) : (
                  WORDS.dueConfirm(asked)
                ),
              }
            : saved.due === "paid"
              ? {
                  tone: owed ? "problem" : "done",
                  text: owed
                    ? WORDS.duePaidMore(saved.paidCents ?? 0, owed.cents)
                    : WORDS.duePaid(saved.paidCents ?? 0),
                }
              : owed
                ? { tone: "problem", text: WORDS.dueNow(owed.cents) }
                : { tone: "done", text: WORDS.cardSaved }
    );
  };

  const card = view.card;
  const live = view.status !== "canceled";

  // someone else pays: the plan and its dates, and who to ask. No price, card, receipts or changes
  if (!view.payer)
    return (
      <Group title={WORDS.plan}>
        <Row name={PLAN_NAMES[view.planId]} />
        {view.endsOn ? (
          <Row name={WORDS.endsShort} value={dayOf(view.endsOn)} />
        ) : (
          <Row name={WORDS.next} value={view.renewsOn ? dayOf(view.renewsOn) : undefined} />
        )}
        <Say tone="note">{child ? OTHER_PAYS : PARENT_PAYS}</Say>
      </Group>
    );

  return (
    // the old view leaves at once (a new key mounts the new one, which slides in), so the pane is
    // never empty and never holds both
    <>
      {step === "cancel" ? (
        <motion.div
          key="cancel"
          className={own.stack}
          initial={still || !moved.current ? false : { x: 36 }}
          animate={{ x: 0 }}
          transition={still ? { duration: 0 } : SLIDE}
        >
          <Group>
            <div className={own.sad}>
              <h2 className={own.serif}>{WORDS.sadTitle}</h2>
              <p>{view.dueCents ? WORDS.sadLineOwing(day, view.dueCents) : WORDS.sadLine(day)}</p>
            </div>
          </Group>
          <Group title={WORDS.why}>
            <Reasons value={reason} onChange={setReason} />
            <Note value={note} onChange={setNote} />
            {said && <Say tone={said.tone}>{said.text}</Say>}
            <div className={styles.pair}>
              <button type="button" className={kit.quiet} disabled={busy} onClick={back}>
                {WORDS.keep}
              </button>
              <button
                type="button"
                className={kit.go}
                disabled={busy}
                aria-busy={busy || undefined}
                onClick={() => void cancel()}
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
          initial={still || !moved.current ? false : { x: -36 }}
          animate={{ x: 0 }}
          transition={still ? { duration: 0 } : SLIDE}
        >
          <Group title={WORDS.plan}>
            <Row name={PLAN_NAMES[view.planId]} note={view.price ?? undefined} />
            {view.endsOn ? (
              <Row
                name={WORDS.endsShort}
                value={dayOf(view.endsOn)}
                below={
                  live ? (
                    <div className={own.keepBox}>
                      <p>{WORDS.endsLine(day)}</p>
                      <button
                        type="button"
                        className={kit.go}
                        disabled={busy}
                        aria-busy={busy || undefined}
                        onClick={() => void keep()}
                      >
                        {WORDS.keep}
                      </button>
                    </div>
                  ) : undefined
                }
              />
            ) : (
              <Row name={WORDS.next} value={view.renewsOn ? dayOf(view.renewsOn) : undefined} />
            )}
          </Group>
          {live && !view.trouble && (
            <PlanChange
              key={reads}
              child={child}
              real={real}
              planId={view.planId}
              term={view.term}
              renewsOn={view.renewsOn}
              want={want}
              onChanged={() => {
                if (!real) setView({ ...view, planId: "pro", price: planPrice("pro", view.term) });
                setReads((n) => n + 1);
                onChanged?.();
              }}
            />
          )}
          {view.status === "past_due" && <Say tone="problem">{WORDS.pastDue}</Say>}
          {view.trouble && <Say tone="problem">{WORDS.trouble}</Say>}
          {said && <Say tone={said.tone}>{said.text}</Say>}

          {live && !view.trouble && (
            <Group title={WORDS.card}>
              <Row
                name={card ? WORDS.cardName(card.brand, card.last4) : WORDS.noCard}
                note={card ? WORDS.expires(card.expMonth, card.expYear) : undefined}
                below={
                  step === "card" ? (
                    <CardForm
                      child={child}
                      dark={dark}
                      due={
                        view.dueCents && view.dueInvoice
                          ? { invoiceId: view.dueInvoice, cents: view.dueCents }
                          : null
                      }
                      onClose={() => open("page")}
                      onSaved={afterSave}
                    />
                  ) : undefined
                }
              >
                {step !== "card" && (
                  <button
                    type="button"
                    className={kit.quiet}
                    onClick={() =>
                      real
                        ? open("card")
                        : setSaid({
                            tone: "note",
                            text: "On a real account this opens the card form.",
                          })
                    }
                  >
                    {card ? WORDS.change : WORDS.add}
                  </button>
                )}
              </Row>
            </Group>
          )}

          {!view.trouble && (
            <Group title={WORDS.receipts}>
              {view.receipts.length ? (
                view.receipts.map((r) => (
                  <Row key={r.id} name={dayOf(r.at)} note={WORDS.paid(r.cents)}>
                    {r.url && (
                      <a className={kit.quiet} href={r.url} target="_blank" rel="noreferrer">
                        {WORDS.receipt}
                      </a>
                    )}
                  </Row>
                ))
              ) : (
                <Row name={WORDS.noReceipts} />
              )}
            </Group>
          )}

          {live && !view.endsOn && (
            <Group>
              <Row name={WORDS.cancelRow}>
                <button type="button" className={kit.quiet} onClick={() => open("cancel")}>
                  {WORDS.cancel}
                </button>
              </Row>
            </Group>
          )}
        </motion.div>
      )}
    </>
  );
}
