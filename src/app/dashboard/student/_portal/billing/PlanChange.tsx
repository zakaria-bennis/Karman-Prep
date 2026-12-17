"use client";

/*
 * Changing a renewing plan on Karman's own billing page, not Stripe's (billing test, 2026-12-17).
 * Practice shows Pro with "Upgrade": a small step below it says what Stripe itself will charge
 * today (its own prorated preview), then Pro's price and the day it is next taken, and one button.
 * Pro shows Practice with "Switch": from the next payment, nothing charged or refunded now, with
 * "Keep Pro" to undo it until then. Every action is the server's (plan-change-actions.ts); the
 * button waits for each answer, so a second press does nothing. On the design page (no real
 * account) nothing reaches Stripe.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  actionChangeState,
  actionKeepPro,
  actionSwitchDown,
  actionUpgrade,
  actionUpgradeCheck,
  actionUpgradeQuote,
} from "@/lib/portal/plan-change-actions";
import {
  UPGRADE_BLOCK_WORDS,
  type ChangeState,
  type UpgradeAnswer,
  type UpgradeQuote,
} from "@/lib/portal/plan-change-model";
import { planPrice, type RenewingPlanId } from "@/lib/portal/billing-model";
import type { BillingTerm } from "@/lib/integrations/stripe/prices";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import kit from "@/components/portal-kit/kit.module.css";
import { Group, Row, Say } from "../settingsControls";
import styles from "../settings.module.css";
import own from "./billing.module.css";
import { WORDS, dayOf, money } from "./words";

type Said = { tone: "done" | "problem" | "note"; text: ReactNode } | null;

/** The design page's made-up quote: what a real account would be shown. */
const STAND_IN_QUOTE = (term: BillingTerm, renewsOn: string | null): UpgradeQuote => ({
  todayCents: 1548,
  priceCents: 6900,
  term,
  nextOn: renewsOn ?? new Date().toISOString(),
  at: 0,
});

export function PlanChange({
  child,
  real,
  planId,
  term,
  renewsOn,
  want,
  onChanged,
}: {
  /** The connected student whose plan it is, from the parent portal; unset for the student's own. */
  child?: string;
  real: boolean;
  /** The plan as the billing page read it. */
  planId: RenewingPlanId;
  term: BillingTerm;
  /** The next payment's day, while the plan renews. */
  renewsOn: string | null;
  /** A plan picked on the pricing page: Pro opens the upgrade step at once. */
  want?: "practice" | "pro" | null;
  /** Called once the plan changed, so the page reads it again. */
  onChanged: () => void;
}) {
  const [state, setState] = useState<ChangeState | null>(
    real
      ? null
      : {
          planId,
          term,
          blocked: null,
          switchOn: null,
          approveUrl: null,
          waiting: false,
          upgradeBlocked: null,
        }
  );
  const [step, setStep] = useState<"rows" | "up" | "down">("rows");
  const [quote, setQuote] = useState<UpgradeQuote | null>(null);
  const [said, setSaid] = useState<Said>(null);
  const [busy, setBusy] = useState(false);
  // a second press before the screen redraws still finds the first one under way
  const inFlight = useRef(false);
  const asked = useRef(false);
  // every action names the child when the paying parent acts from the parent portal
  const as = child ? { child } : {};

  useEffect(() => {
    if (!real) return;
    let live = true;
    actionChangeState(child ? { child } : {})
      .then((r) => {
        if (!live) return;
        if (r.ok) setState(r.state);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [real, planId, child]);

  /** One press at a time: the button waits for the server. */
  const once = async (work: () => Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await work();
    } catch {
      setSaid({ tone: "problem", text: WORDS.failed });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  /** Asks Stripe what Pro costs today, and opens the step. */
  const openUp = () =>
    once(async () => {
      setSaid(null);
      if (!real) {
        setQuote(STAND_IN_QUOTE(term, renewsOn));
        return setStep("up");
      }
      const r = await actionUpgradeQuote(as);
      if (!r.ok) return setSaid({ tone: "problem", text: r.error });
      setQuote(r.quote);
      setStep("up");
    });

  // a plan picked on the pricing page opens its step once
  useEffect(() => {
    if (asked.current || want !== "pro" || !state || state.planId !== "practice") return;
    if (state.blocked || state.approveUrl || state.waiting || state.upgradeBlocked) return;
    asked.current = true;
    void openUp();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the state first arrives
  }, [state, want]);

  /** What the server said about an upgrade, on the page. */
  const show = (r: UpgradeAnswer, cents: number) => {
    if (r.result === "paid") {
      setStep("rows");
      setQuote(null);
      setSaid({ tone: "done", text: WORDS.upgraded });
      return onChanged();
    }
    if (r.result === "changed" && r.quote) {
      setQuote(r.quote);
      return setSaid({ tone: "note", text: WORDS.priceMoved(r.quote.todayCents) });
    }
    if (r.result === "confirm") {
      setStep("rows");
      setState((s) => (s ? { ...s, approveUrl: r.approveUrl } : s));
      return setSaid({ tone: "problem", text: WORDS.upgradeConfirm(cents) });
    }
    if (r.result === "waiting") {
      setStep("rows");
      setState((s) => (s ? { ...s, waiting: true } : s));
      return setSaid({ tone: "note", text: WORDS.upgradeProcessing });
    }
    if (r.result === "declined") {
      setStep("rows");
      setQuote(null);
      return setSaid({ tone: "problem", text: WORDS.upgradeDeclined(cents) });
    }
    setSaid({ tone: "problem", text: WORDS.upgradeUnknown });
  };

  const upgrade = () =>
    once(async () => {
      if (!quote) return;
      setSaid(null);
      if (!real) return show({ ok: true, result: "paid", approveUrl: null, quote: null }, 0);
      const r = await actionUpgrade({ at: quote.at, todayCents: quote.todayCents, ...as });
      if (!r.ok) return setSaid({ tone: "problem", text: r.error });
      show(r, quote.todayCents);
    });

  /** After approving on Stripe's page: is Pro on now? */
  const check = () =>
    once(async () => {
      const r = await actionUpgradeCheck(as);
      if (!r.ok) return setSaid({ tone: "problem", text: r.error });
      if (r.result === "paid") {
        setState((s) => (s ? { ...s, approveUrl: null } : s));
        setSaid({ tone: "done", text: WORDS.upgraded });
        return onChanged();
      }
      if (r.result === "confirm") return setSaid({ tone: "problem", text: WORDS.notYet });
      if (r.result === "waiting") return setSaid({ tone: "note", text: WORDS.upgradeProcessing });
      if (r.result === "declined") {
        setState((s) => (s ? { ...s, approveUrl: null } : s));
        return setSaid({ tone: "problem", text: WORDS.upgradeDeclinedLater });
      }
      setState((s) => (s ? { ...s, approveUrl: null } : s));
      setSaid({ tone: "problem", text: WORDS.upgradeUnknown });
    });

  const switchDown = () =>
    once(async () => {
      setSaid(null);
      const r = real ? await actionSwitchDown(as) : { ok: true as const, on: renewsOn ?? "" };
      if (!r.ok) return setSaid({ tone: "problem", text: r.error });
      setStep("rows");
      setState((s) => (s ? { ...s, switchOn: r.on } : s));
      setSaid({ tone: "done", text: WORDS.doneDown(dayOf(r.on)) });
    });

  const keepPro = () =>
    once(async () => {
      setSaid(null);
      const r = real ? await actionKeepPro(as) : { ok: true as const };
      if (!r.ok) return setSaid({ tone: "problem", text: r.error });
      setState((s) => (s ? { ...s, switchOn: null } : s));
      setSaid({ tone: "done", text: WORDS.doneKeepPro });
    });

  if (!state) return null;
  const other: RenewingPlanId = state.planId === "practice" ? "pro" : "practice";
  const otherPrice = planPrice(other, state.term) ?? "";
  const close = () => {
    setStep("rows");
    setQuote(null);
    setSaid(null);
  };
  const pair = (go: string, onGo: () => void) => (
    <div className={styles.pair}>
      <button type="button" className={kit.quiet} disabled={busy} onClick={close}>
        {WORDS.neverMind}
      </button>
      <button
        type="button"
        className={kit.go}
        disabled={busy}
        aria-busy={busy || undefined}
        onClick={() => void onGo()}
      >
        {go}
      </button>
    </div>
  );

  return (
    <Group title={WORDS.changeTitle}>
      {state.switchOn ? (
        <Row
          name={WORDS.downSet}
          value={dayOf(state.switchOn)}
          below={
            <div className={own.keepBox}>
              <p>{WORDS.downSetLine}</p>
              <button
                type="button"
                className={kit.go}
                disabled={busy}
                aria-busy={busy || undefined}
                onClick={() => void keepPro()}
              >
                {WORDS.keepPro}
              </button>
            </div>
          }
        />
      ) : (
        <Row
          name={PLAN_NAMES[other]}
          note={otherPrice}
          below={
            step === "up" && quote ? (
              <div className={own.quote}>
                <Row name={WORDS.today} note={WORDS.todayNote} value={money(quote.todayCents)} />
                <Row
                  name={WORDS.then}
                  value={WORDS.thenLine(planPrice("pro", quote.term) ?? "", dayOf(quote.nextOn))}
                />
                {pair(WORDS.payAndUpgrade(quote.todayCents), upgrade)}
              </div>
            ) : step === "down" ? (
              <div className={own.cardForm}>
                <p className={own.small}>
                  {WORDS.downLine(otherPrice, dayOf(renewsOn ?? new Date().toISOString()))}
                </p>
                {pair(WORDS.downConfirm, switchDown)}
              </div>
            ) : undefined
          }
        >
          {step === "rows" && !state.approveUrl && !state.waiting && (
            <button
              type="button"
              className={kit.quiet}
              disabled={busy}
              onClick={() =>
                other === "pro"
                  ? state.upgradeBlocked
                    ? setSaid({ tone: "note", text: UPGRADE_BLOCK_WORDS[state.upgradeBlocked] })
                    : void openUp()
                  : (setSaid(null), setStep("down"))
              }
            >
              {other === "pro" ? WORDS.upgrade : WORDS.switchDown}
            </button>
          )}
        </Row>
      )}
      {state.waiting && <Row name={WORDS.upgradeProcessing} />}
      {state.approveUrl && (
        <Row
          name={WORDS.upgradeWaiting}
          below={
            <div className={styles.pair}>
              <a className={kit.quiet} href={state.approveUrl} target="_blank" rel="noreferrer">
                {WORDS.approve}
              </a>
              <button
                type="button"
                className={kit.go}
                disabled={busy}
                aria-busy={busy || undefined}
                onClick={() => void check()}
              >
                {WORDS.approved}
              </button>
            </div>
          }
        />
      )}
      {said && <Say tone={said.tone}>{said.text}</Say>}
    </Group>
  );
}
