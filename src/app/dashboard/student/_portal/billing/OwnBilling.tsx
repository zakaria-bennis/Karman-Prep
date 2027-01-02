"use client";

/*
 * Karman's own billing page for a Pro plan (founder, 2026-12-05; design A, "Rows"), in place of
 * Stripe's hosted page: the plan and its next payment or last day, the card, the receipts, change
 * the card, cancel with a reason, and keep the plan after all. Billing reads as more Settings rows.
 * The cancel step takes the folder's place (it slides in, as a folder does) and Keep my plan brings
 * the rows back. The slide moves the content only: it is never hidden, so a slide that never runs
 * (reduced motion, a slow phone, a test browser) still shows the whole page. Every action is the
 * server's (src/lib/portal/billing-actions.ts), which acts only for whoever pays for the plan. A
 * plan someone else pays for (a parent) shows its name and dates and one line, nothing more. The
 * paying parent gets these same rows in the parent portal, for each child (`child`). On the design
 * page (no real account) a made-up Pro plan moves through the same steps and nothing reaches
 * Stripe. The term (monthly, 3 months, 12 months) can change from the next payment on
 * (TermChange.tsx).
 */
import { motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useStill } from "@/lib/painting/useStill";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import { PRO_DEFAULT_TERM } from "@/lib/marketing/offer";
import {
  actionBillingDetails,
  actionCancelPlan,
  actionKeepPlan,
} from "@/lib/portal/billing-actions";
import {
  OTHER_PAYS,
  PARENT_PAYS,
  planPrice,
  yearPlanPaid,
  yearPlanUnpaid,
  type BillingView,
  type CancelReason,
} from "@/lib/portal/billing-model";
import kit from "@/components/portal-kit/kit.module.css";
import { Group, Row, Say } from "../settingsControls";
import styles from "../settings.module.css";
import type { CardSaved } from "@/lib/portal/billing-actions";
import { CardForm } from "./CardForm";
import { TermChange } from "./TermChange";
import { Note, Reasons } from "./CancelBits";
import own from "./billing.module.css";
import { WORDS, dayOf, money } from "./words";

const SLIDE = { type: "spring", stiffness: 460, damping: 36, mass: 1 } as const;

/** The design page's made-up plan: Pro on its default term, renewing on January 4. */
const STAND_IN: BillingView = {
  planId: "pro",
  term: PRO_DEFAULT_TERM,
  price: planPrice("pro", PRO_DEFAULT_TERM),
  status: "active",
  renewsOn: "2027-01-04T12:00:00Z",
  endsOn: null,
  paidThrough: null,
  card: { brand: "visa", last4: "4242", expMonth: 8, expYear: 2028 },
  receipts: [],
  trouble: false,
  dueCents: null,
  dueInvoice: null,
  payer: true,
};

type Said = { tone: "done" | "problem" | "note"; text: ReactNode } | null;

/** "every month", for a plan whose next payment is a whole one although a Cohort seat ends it: more follow. */
const billedOften = (view: BillingView) =>
  view.payer && view.status !== "past_due" && view.term !== "year" && !view.nextIsLast
    ? view.term === "month"
      ? "every month"
      : "every 3 months"
    : null;

/** What the next payment of a plan that is kept is called, and its sum where a Cohort seat makes it less. */
const keptAs = (view: BillingView) => ({
  once: view.term === "year",
  free: view.status === "trialing",
  sum: view.nextCents ? money(view.nextCents) : undefined,
});

export function OwnBilling({
  child,
  name,
  real,
  dark,
  fallback,
  extra,
  onPlanChanged,
}: {
  /** The connected student whose plan it is, in the parent portal; unset on the student's own. */
  child?: string;
  /** That student's first name: the plan and the cancel step say whose plan it is. */
  name?: string;
  real: boolean;
  dark: boolean;
  /** The plain Plan card: shown while the billing loads, and when there is none to show. */
  fallback: ReactNode;
  /** The way on that belongs to the sentence above the page (a class not running): on the Plan card, as on `fallback`. */
  extra?: ReactNode;
  /** The plan was canceled, kept or changed here: what the rest of the page says about it is read again. */
  onPlanChanged?: () => void;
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
  const sad = useRef<HTMLHeadingElement>(null);
  // what an action came to is brought into view: the page is long, and a cancel said nothing where the eyes were
  const answer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!said || step !== "page") return;
    answer.current?.focus({ preventScroll: true });
    answer.current?.scrollIntoView?.({ block: "center" });
  }, [said, step]);
  // what canceling does is read before the button: the step opens at its first words, not where Cancel stood
  useEffect(() => {
    if (step !== "cancel") return;
    sad.current?.focus({ preventScroll: true });
    sad.current?.scrollIntoView?.({ block: "center" });
  }, [step]);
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
  }, [real, child]);

  // "it ends on January 4" stood in the warning before disconnecting, after the plan had been kept (2027-01-01)
  const told = useRef<string | null>(null);
  const now = view && [view.status, view.endsOn, view.renewsOn, view.nextTerm].join(" ");
  useEffect(() => {
    if (!now) return;
    if (told.current && told.current !== now) onPlanChanged?.();
    told.current = now;
  }, [now, onPlanChanged]);

  if (!view)
    return (
      <>
        {fallback}
        {said && <Say tone={said.tone}>{said.text}</Say>}
      </>
    );

  // the last day of paid time: the set end, else the day the next payment would be taken
  const day = dayOf(view.endsOn ?? view.renewsOn ?? new Date().toISOString());
  // a 12-month plan whose one payment failed: no paid time, and canceling ends it at once
  const unpaidYear = yearPlanUnpaid({ status: view.status, billing_term: view.term });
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

  /** "Keep my plan", before anything was canceled here. It may have been in another tab, so the plan is read again:
   *  a page that looked kept went on to end. */
  const stay = () => {
    back();
    if (!real) return;
    void actionBillingDetails(as)
      .then((r) => r.ok && r.view && setView(r.view))
      .catch(() => null);
  };

  /** A new length was refused: canceled on another device, most likely. The plan is read again, and what stood under
   *  the last press goes: a red line and a green "Done" were on the page together (2027-01-01). */
  const notChanged = async () => {
    setSaid(null);
    const r = real ? await actionBillingDetails(as).catch(() => null) : null;
    if (!r?.ok || !r.view) return;
    setView(r.view);
    if (r.view.endsOn && !view.endsOn) setSaid({ tone: "problem", text: WORDS.lengthEnded });
  };

  /** The plan as the server has it now; what the page worked out itself when that cannot be read. */
  const fresh = async (worked: BillingView) => {
    const r = real ? await actionBillingDetails(as).catch(() => null) : null;
    // one read a moment too early still has the plan as it was before the press
    // (a plan kept beside a Cohort seat still has a last day: the day the seat opens)
    const ends = r?.ok && r.view && !r.view.cohortEndsOn ? r.view.endsOn : null;
    return r?.ok && r.view && !ends === !worked.endsOn ? r.view : worked;
  };

  /** Ends the plan at the close of its paid time, or at once when none was paid for. One tap at a time: the button waits. */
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
        : { ok: true as const, endsOn: view.renewsOn, ended: false };
      if (!r?.ok) return setSaid({ tone: "problem", text: r?.error ?? WORDS.failed });
      const ends = r.endsOn ?? view.renewsOn;
      const worked: BillingView = {
        ...view,
        renewsOn: null,
        nextTerm: undefined,
        endsOn: ends,
        cohortEndsOn: undefined,
        ...(r.ended
          ? { status: "canceled", dueCents: null, dueInvoice: null }
          : unpaidYear // paid in the meantime: the 12 months run, and nothing is owed
            ? { status: "active", dueCents: null, dueInvoice: null, paidThrough: ends }
            : {}),
      };
      // its length may have changed on another device: Keep must name the plan that is kept
      setView(r.ended || unpaidYear ? worked : await fresh(worked));
      back();
      setSaid({
        tone: "done",
        text: r.ended ? WORDS.doneEnded : WORDS.doneCancel(ends ? dayOf(ends) : day),
      });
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
        : { ok: true as const, renewsOn: view.endsOn };
      if (!r?.ok) return setSaid({ tone: "problem", text: r?.error ?? WORDS.failed });
      const renews = r.renewsOn ?? view.endsOn;
      // in the free days a change of length is made at once: the plan kept is not the one first shown
      const now = await fresh({ ...view, renewsOn: renews, endsOn: null });
      setView(now);
      setSaid({
        tone: "done",
        text: WORDS.doneKeep(renews ? dayOf(renews) : day, keptAs(now)),
      });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  /** A card was saved: show what Stripe says now, and what happened to any payment owed. */
  const afterSave = (saved: CardSaved) => {
    const owed = saved.owed;
    const status = owed ? "past_due" : saved.due === "paid" ? "active" : view.status;
    setView({
      ...view,
      card: saved.card ?? view.card,
      status,
      paidThrough: yearPlanPaid({ status, billing_term: view.term })
        ? (view.endsOn ?? view.renewsOn)
        : null,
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

  // a payment that failed is what comes next, never the one after it: Stripe has moved the plan's dates on
  // by a whole period already. The 12-month plan has no next payment: once paid, its last day paid for
  const dates =
    view.status === "past_due" ? (
      <Row name={WORDS.due} value={view.dueCents ? money(view.dueCents) : undefined} />
    ) : view.paidThrough ? (
      <Row name={WORDS.paidThrough} value={dayOf(view.paidThrough)} />
    ) : (
      <Row
        name={view.status === "trialing" ? WORDS.first : WORDS.next}
        note={view.status === "trialing" && !child ? WORDS.freeDays : undefined}
        value={
          view.renewsOn
            ? `${view.nextCents ? `${money(view.nextCents)} on ` : ""}${dayOf(view.renewsOn)}`
            : undefined
        }
      />
    );
  // set to end by the family, so it can be kept
  const ending = view.paidThrough || unpaidYear || view.cohortEndsOn ? null : view.endsOn;
  // set to end by a Cohort seat: said beside any payment still to come, and never offered to be kept
  const rows = view.cohortEndsOn ? (
    <>
      {view.paidThrough || unpaidYear || view.renewsOn ? dates : null}
      <Row
        name={WORDS.endsShort}
        note={WORDS.endsWithCohort(!!child, !!view.renewsOn, billedOften(view))}
        value={dayOf(view.cohortEndsOn)}
      />
    </>
  ) : (
    dates
  );
  // someone else pays: the plan and its dates, and who to ask. No price, card, receipts or changes
  if (!view.payer)
    return (
      <Group title={WORDS.plan}>
        <Row name={PLAN_NAMES[view.planId]} />
        {ending ? <Row name={WORDS.endsShort} value={dayOf(ending)} /> : rows}
        {ending && view.stays && <Say tone="note">{WORDS.stays(!!child, view.stays)}</Say>}
        {extra}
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
              <h2 ref={sad} tabIndex={-1} className={own.serif} style={{ outline: "none" }}>
                {WORDS.sadTitle}
              </h2>
              <p>
                {unpaidYear
                  ? WORDS.sadLineUnpaid
                  : view.dueCents
                    ? WORDS.sadLineOwing(day, view.dueCents)
                    : WORDS.sadLine(day, name, view.status === "trialing")}
              </p>
              {view.stays ? (
                <p>{WORDS.stays(!!child, view.stays)}</p>
              ) : view.cohortEndsOn && view.renewsOn ? (
                <p>{WORDS.gap(!!child, dayOf(view.cohortEndsOn))}</p>
              ) : (
                view.planId === "pro" && !view.cohortEndsOn && <p>{WORDS.sadGuarantee}</p>
              )}
            </div>
          </Group>
          <Group title={WORDS.why}>
            <Reasons value={reason} onChange={setReason} />
            <Note value={note} onChange={setNote} />
            {said && <Say tone={said.tone}>{said.text}</Say>}
            <div className={styles.pair}>
              {/* the bright one keeps the plan; canceling is one press beside it */}
              <button type="button" className={kit.go} disabled={busy} onClick={stay}>
                {WORDS.keep}
              </button>
              <button
                type="button"
                className={kit.quiet}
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
          {/* first: someone who pressed for Pro and landed here learns why at once */}
          {view.status === "past_due" && <Say tone="problem">{WORDS.pastDue}</Say>}
          <Group title={WORDS.plan}>
            <Row
              name={name ? `${PLAN_NAMES[view.planId]} for ${name}` : PLAN_NAMES[view.planId]}
              note={view.price ?? undefined}
            />
            {ending ? (
              <Row
                name={WORDS.endsShort}
                value={dayOf(ending)}
                below={
                  live ? (
                    <div className={own.keepBox}>
                      <p>
                        {WORDS.endsLine(day, keptAs(view))}
                        {view.keptUntil &&
                          ` ${WORDS.keptUntil(!!child, dayOf(view.keptUntil), view.nextCents ? billedOften(view) : null)}`}
                      </p>
                      {view.keptUntil && !view.stays && (
                        <p>{WORDS.gap(!!child, dayOf(view.keptUntil))}</p>
                      )}
                      {view.stays && <p>{WORDS.stays(!!child, view.stays)}</p>}
                      <button
                        type="button"
                        className={kit.go}
                        disabled={busy}
                        aria-busy={busy || undefined}
                        data-now
                        onClick={() => void keep()}
                      >
                        {WORDS.keep}
                      </button>
                    </div>
                  ) : undefined
                }
              />
            ) : (
              rows
            )}
            <TermChange
              key={view.nextTerm ?? view.term}
              view={view}
              child={child}
              real={real}
              onRefused={() => void notChanged()}
              onChanged={async (nextTerm) => {
                // in the free days the plan itself has changed by now (next-term.ts), not only what comes next
                const free = nextTerm && view.status === "trialing";
                const worked = free
                  ? {
                      ...view,
                      term: nextTerm,
                      price: planPrice("pro", nextTerm),
                      nextCents: undefined,
                      shorterEnds: undefined,
                    }
                  : { ...view, nextTerm };
                const read = await fresh(worked);
                setView(free && read.term !== nextTerm ? worked : read);
                if (free) return setSaid({ tone: "done", text: WORDS.doneLengthFree(day) });
                setSaid({
                  tone: "done",
                  text: nextTerm ? WORDS.doneLength(day) : WORDS.doneLengthKept,
                });
              }}
            />
            {extra}
          </Group>
          {view.status === "paused" && <Say tone="problem">{WORDS.paused}</Say>}
          {view.trouble && <Say tone="problem">{WORDS.trouble}</Say>}
          {said && (
            <div ref={answer} tabIndex={-1} style={{ outline: "none" }}>
              <Say tone={said.tone}>{said.text}</Say>
            </div>
          )}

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

          {live && (unpaidYear || !view.endsOn) && (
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
