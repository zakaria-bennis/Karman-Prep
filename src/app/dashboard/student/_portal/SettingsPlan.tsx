"use client";

// Settings: Plan and billing. A signed-in student sees their exact plan (Free, Pro, the
// Cohort...) and how it is held (paid through a date, from a school or a tutor, ending after the
// SAT), and Pro above it when they can move up (Free, or Practice from a school or a tutor). A Pro
// plan paid through Stripe shows Karman's own billing page in place of the Plan card
// (billing/OwnBilling.tsx): next payment, card, receipts, cancel and keep. No link leads to
// Stripe's own billing page. Last, the support rows and "Delete my account" (Help in
// SettingsAccount.tsx).
// /billing sends a student here, carrying Pro and the term picked on the pricing page
// (?plan=pro&term=), which is then offered with one "Continue to payment".
// Checkout is /checkout/start. The design page
// shows made-up ones.
// While the site password is on, the testing switch (SettingsTester.tsx) comes first and the
// Upgrade offers step aside.
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CONTACT, PRIVATE_PACKAGES, PRO_PLAN } from "@/lib/marketing/offer";
import { findStripePrice, priceLabel, type BillingTerm } from "@/lib/integrations/stripe/prices";
import { DEFAULT_TERM, TERM_CHOICES, checkoutHref, giverOf, offersPro } from "@/lib/portal/locks";
import { actionPlanState } from "@/lib/portal/settings-plan-actions";
import { planStateLine, readChoice, type PlanState } from "@/lib/portal/settings-rules";
import { seatWaitsLine } from "@/lib/plans/opening-words";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import { CHECKOUT_NOTICES, noticeOf } from "@/lib/checkout/notices";
import type { Plan } from "./plans";
import { usePortalData } from "./portalData";
import { hours, hoursText } from "./scheduleData";
import { Group, Row, Say, Seg } from "./settingsControls";
import { Help } from "./SettingsAccount";
import { OwnBilling } from "./billing/OwnBilling";
import { TesterSwitch } from "./SettingsTester";
import { TestAccounts } from "./SettingsTestAccounts";
import type { PaneProps } from "./SettingsPanes";
import kit from "@/components/portal-kit/kit.module.css";
import styles from "./settings.module.css";
import { speedStart } from "@/lib/analytics/speed";

const dollars = (n: number) => `$${n.toLocaleString("en-US")}`;
const dayOf = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

/** The design page's made-up plan for each menu. */
const STAND_IN: Record<Plan, PlanState> = {
  practice: {
    planId: "pro",
    source: "subscription",
    endsAt: "2026-12-03T12:00:00Z",
    status: "active",
    hasBilling: true,
    renewing: true,
    testing: false,
  },
  cohort: {
    planId: "cohort",
    source: "purchase",
    endsAt: "2027-03-14T12:00:00Z",
    status: null,
    hasBilling: false,
    renewing: false,
    testing: false,
  },
  private: {
    planId: "private-20",
    source: "purchase",
    endsAt: null,
    status: null,
    hasBilling: false,
    renewing: false,
    testing: false,
  },
};

/** "$199 every 3 months": Pro's price on a term, in words. */
const price = (term: BillingTerm) => {
  const spec = findStripePrice(PRO_PLAN.id, term);
  return spec ? priceLabel(spec) : undefined;
};

export function PlanPane({ plan, onGo, dark }: PaneProps) {
  const real = usePortalData();
  const q = useSearchParams();
  const choice = readChoice((key) => q.get(key));
  const required = q.get("required") === "1";
  const [state, setState] = useState<PlanState | null>(real ? null : STAND_IN[plan]);
  const [problem, setProblem] = useState<string | null>(null);
  const [term, setTerm] = useState<BillingTerm>(choice?.term ?? DEFAULT_TERM);
  const [busy, setBusy] = useState(false);
  // a refused purchase lands here saying why (?said=, src/lib/checkout/notices.ts)
  const [said, setSaid] = useState<string | null>(() => noticeOf(q.get("said")));
  // once said, the notice leaves the address, so a reload or a shared link does not say it again
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("said")) return;
    url.searchParams.delete("said");
    window.history.replaceState(window.history.state, "", url);
  }, []);

  useEffect(() => {
    if (!real) return;
    let live = true;
    actionPlanState({})
      .then((r) => {
        if (!live) return;
        if (r.ok) setState(r);
        else setProblem(r.error);
      })
      .catch(() => live && setProblem("Your plan didn't load. Try again in a moment."));
    return () => {
      live = false;
    };
  }, [real]);

  /* Pro is bought on our payment page */
  const upgrade = (t: BillingTerm) => {
    setSaid(null);
    if (!real) return setSaid("On a real account this opens checkout.");
    setBusy(true);
    speedStart("checkout");
    window.location.href = checkoutHref(t);
  };

  const planId = state?.planId ?? real?.planId ?? STAND_IN[plan].planId;
  const ledger = real?.schedule ? hours(real.schedule.account) : null;
  const left = real ? (ledger?.left ?? null) : plan === "private" ? 12 : null;
  // a student already paying for Pro is never offered it again
  const canUpgrade = !!state && !state.renewing && offersPro(planId);
  const offer = choice && canUpgrade ? choice : null;
  // one whose school or tutor gives them Karman is sold nothing here; only what they came to buy themselves is offered
  const sells = !giverOf(real);
  // one with Private hours of their own tops them up here, whoever gives them Karman
  const sellsHours = sells || planId.startsWith("private");
  const line = state ? planStateLine(state) : null;
  // what stands under the plan waits for the plan: drawn at once, it was pushed down the page as the rest came in
  const [billed, setBilled] = useState(false);
  const whole = !real || !!problem || (!!state && (!state.renewing || billed));
  // the founder's Cohort sentence asks for a call: said first, above the card, and the call is a row
  // on the card's glass (it reads on any sky), only with that sentence. Every other notice keeps its
  // place below.
  const cohortEnded = said === CHECKOUT_NOTICES["cohort-ended"];
  // a class that will not run: said in the same place, with the way to the next one
  const notRunning = said === CHECKOUT_NOTICES["cohort-not-running"];
  const saidFirst = cohortEnded || notRunning;

  // on whichever card shows the plan: the one below, or a renewing plan's own billing page
  const wayOn = (saidFirst || state?.cohortOpens) && (
    <>
      {state?.cohortOpens && <Row name="Cohort" note={seatWaitsLine(state.cohortOpens)} />}
      {cohortEnded && (
        <Row name="Talk to us first">
          <Link className={kit.quiet} href="/call">
            Book a call
          </Link>
        </Row>
      )}
      {notRunning && (
        <Row name="Next class">
          <Link className={kit.quiet} href="/reserve">
            Reserve a seat
          </Link>
        </Row>
      )}
    </>
  );

  const planCard = (
    <Group title="Plan">
      <Row name={PLAN_NAMES[planId]} note={line ?? undefined} />
      {wayOn}
      {left !== null && (
        // booked hours are off "left" but still to be held, and they keep the plan open too
        <Row
          name={`${hoursText(left)} ${left === 1 ? "hour" : "hours"} left`}
          note={ledger?.booked ? `${hoursText(ledger.booked)} booked` : undefined}
        >
          <button type="button" className={kit.go} onClick={() => onGo("schedule")}>
            Add hours
          </button>
        </Row>
      )}
    </Group>
  );

  return (
    <>
      {real && state?.testing && <TesterSwitch planId={planId} />}
      {state?.testAccount !== undefined && (
        <TestAccounts now={state.testAccount} accounts={state.testAccounts ?? []} />
      )}
      {saidFirst && <Say tone="problem">{said}</Say>}
      {state?.renewing ? (
        // Karman's own billing page holds the plan, its next payment, card, receipts and cancel;
        // the Plan card stands in while it loads, or if Stripe's side cannot be read
        <OwnBilling
          real={!!real}
          dark={dark}
          fallback={planCard}
          extra={wayOn}
          onRead={() => setBilled(true)}
        />
      ) : (
        planCard
      )}
      {problem && <Say tone="problem">{problem}</Say>}
      {required && !offer && canUpgrade && <Say>That page needs a paid plan.</Say>}

      {offer && (
        <Group title="Your choice">
          <Row name={PRO_PLAN.name} note={price(offer.term)} />
          {required && <Say>That page needs a paid plan.</Say>}
          <div className={styles.pair}>
            <button
              type="button"
              className={kit.go}
              disabled={busy}
              onClick={() => upgrade(offer.term)}
            >
              Continue to payment
            </button>
          </div>
        </Group>
      )}

      {/* while testing, plans are tried with the switch above, never bought by mistake */}
      {!offer && !state?.testing && canUpgrade && sells && (
        <Group title="Upgrade">
          <Seg label="How to pay" value={term} options={TERM_CHOICES} onChange={setTerm} />
          <Row name={PRO_PLAN.name} note={price(term)}>
            <button type="button" className={kit.go} disabled={busy} onClick={() => upgrade(term)}>
              Upgrade
            </button>
          </Row>
        </Group>
      )}

      {/* Private hours, bought or topped up at any time on our own payment page; the call stays the
          other way in (founder, 2026-12-02). Each package adds its hours to what is left. A Cohort
          student cannot buy them (founder, 2026-12-02), so sees none of this: the server's own check
          (cohort-now.ts) decides, so the offer and checkout agree. */}
      {whole &&
        !state?.testing &&
        sellsHours &&
        (real ? state?.hoursOffered === true : planId !== "cohort") && (
          <Group title="Private hours">
            {PRIVATE_PACKAGES.map((p) => (
              <Row key={p.id} name={p.name} note={`${p.hours} hours, ${dollars(p.price)}`}>
                {real ? (
                  <a
                    className={kit.go}
                    href={`/checkout/start?plan=${p.id}`}
                    onClick={() => speedStart("checkout")}
                  >
                    Buy
                  </a>
                ) : (
                  <button
                    type="button"
                    className={kit.go}
                    onClick={() => setSaid("On a real account this opens checkout.")}
                  >
                    Buy
                  </button>
                )}
              </Row>
            ))}
            {/* beside the Cohort sentence, its own call on the Plan card is the one: that call is
              about the next cohort, not these hours, and one "Book a call" is enough */}
            {!cohortEnded && (
              <Row name="Talk to us first">
                <Link className={kit.quiet} href={`/call?plan=${PRIVATE_PACKAGES[0].id}`}>
                  Book a call
                </Link>
              </Row>
            )}
          </Group>
        )}

      {/* the SAT date has passed: no hours are offered, and checkout's own words say why, but only
          to a student it concerns: one who has bought Private hours (their receipts are listed
          here) or is on them. A Pro student who never bought hours is not told why an
          offer they never asked for is missing (2026-12-16). */}
      {!said &&
        real &&
        state?.hoursNotice &&
        (!!state.receipts?.length || planId.startsWith("private")) && (
          <Say tone="note">{CHECKOUT_NOTICES[state.hoursNotice]}</Say>
        )}
      {said && !saidFirst && <Say tone="problem">{said}</Say>}

      {/* nothing to bill and no receipt to ask for on the Free plan */}
      {whole &&
        state &&
        (state.hasBilling ||
          !!state.receipts?.length ||
          // the Pro a school or a tutor gives has no bill of theirs
          (planId !== "free" && (sells || planId !== "practice"))) && (
          <Group title="Billing">
            {state.receipts?.map((r) => (
              <Row key={r.id} name={r.label} note={dayOf(r.at)}>
                {r.receiptUrl && (
                  <a className={kit.quiet} href={r.receiptUrl} target="_blank" rel="noreferrer">
                    Receipt
                  </a>
                )}
              </Row>
            ))}
            {/* a renewing plan's receipts are on its own billing page above; a plan paid once
              shows its receipts here, or a way to ask for one */}
            {!state.renewing && !state.receipts?.length && (
              <Row name="Receipts" note="Emailed when you paid">
                <a
                  className={kit.quiet}
                  href={`mailto:${CONTACT.billing}?subject=${encodeURIComponent("A copy of my receipt")}`}
                >
                  Ask for a copy
                </a>
              </Row>
            )}
            {sells && (
              <Row name="Every plan">
                <Link className={kit.quiet} href="/pricing">
                  Compare
                </Link>
              </Row>
            )}
          </Group>
        )}

      {/* report a problem, contact support, delete my account: for every student, on every plan */}
      {whole && <Help />}
    </>
  );
}
