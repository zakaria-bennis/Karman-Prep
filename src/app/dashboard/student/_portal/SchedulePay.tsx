"use client";

// Adding hours, paid for on the spot (founder, 2026-11-17).
//   A card on file comes first: one Pay button, nothing to type ("if they have a card on file, we
//   could just charge that card ... it's just a simple checkout button"). With no card on file the
//   device's own one-tap ways come first (Apple Pay and Google Pay on a phone, Link and Google Pay
//   on a wide screen, where Apple Pay is not pushed). Every other way is behind "More ways to pay".
//   Bulk is cheaper: the price is worked out by the server (see hours-shared.ts) and shown here.
//   The payment is opened as soon as the Schedule tab is (see `warm`), so nothing waits when this
//   sheet comes up; choosing another number of hours changes the same payment.
//   Paid, the sheet celebrates: confetti, the student's character, and the new hours as green
//   squares.
// Card details are typed into Stripe's own frames and never touch this site. A sheet from the
// bottom on a phone, a card in the middle on a wide screen; a press outside it, or Escape, closes it.
import { useAuth } from "@clerk/nextjs";
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
// from /pure: Stripe's own script is fetched when a payment is opened, not by every page that carries this file
import { loadStripe } from "@stripe/stripe-js/pure";
import type { Stripe, StripeElements } from "@stripe/stripe-js";
import {
  HOURS_MAX,
  dollars,
  hoursPriceCents,
  hoursSavingCents,
  sameForMore,
} from "@/lib/schedule/hours-shared";
import { Buddy } from "./HomeworkBuddy";
import { look } from "./stripeLook";
import { calm } from "./homeworkMotion";
import { confetti } from "@/components/shared/confetti";
import { press, useCount } from "./scheduleMotion";
import styles from "./schedulePay.module.css";

type Card = { id: string; brand: string; last4: string };
type Opened = { clientSecret: string; intentId: string; stripe: Stripe; card: Card | null };

const QUICK = [1, 5, 10, 20];
const BRAND: Record<string, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "Amex",
  discover: "Discover",
};

// ---- the payment is made ready before it is asked for ----
// It is kept for one account (its Clerk id, "-" when signed out): this module lives as long as the
// tab, and the payment holds that account's saved card and a key to pay with it, so another account
// signing in here never sees or uses it.
let ready: { who: string; at: Promise<Opened> } | null = null;
/** The amount changes, in order, kept with the payment rather than with one sheet: a sheet
 *  reopened while the last one's change is still on its way sends its own after it, so the
 *  server ends on the hours shown now. `sending` counts those not yet answered. */
let changing: Promise<boolean> = Promise.resolve(true);
const CHANGE_MS = 10_000;
let sending = 0;
function opening(who: string): Promise<Opened> {
  if (ready?.who !== who) {
    const at = open();
    ready = { who, at };
    // one that failed while the tab warmed it is not kept: the sheet opens a fresh one
    at.catch(() => {
      if (ready?.at === at) ready = null;
    });
  }
  return ready.at;
}
async function open(): Promise<Opened> {
  const res = await fetch("/api/schedule/hours", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ hours: 1 }),
  }).catch(() => {
    throw new Error(NOT_LOADED);
  });
  const body = (await res.json().catch(() => ({}))) as {
    clientSecret?: string;
    intentId?: string;
    publishableKey?: string;
    card?: Card | null;
    error?: string;
  };
  if (!res.ok || !body.clientSecret || !body.intentId || !body.publishableKey)
    throw new Error(body.error || "The payment could not be opened.");
  const stripe = await loadStripe(body.publishableKey).catch(() => null);
  if (!stripe) throw new Error(NOT_LOADED);
  return {
    clientSecret: body.clientSecret,
    intentId: body.intentId,
    stripe,
    card: body.card ?? null,
  };
}
/** Called when the Schedule tab opens, so paying is ready the moment hours are wanted. */
export function warm(who: string) {
  // a failure is said when the sheet is opened, not here
  opening(who).catch(() => {});
}

/** Stripe's script or our own answer never arrived: said with a Try again button. */
const NOT_LOADED = "The payment didn't load. Check your connection, or turn off your ad blocker.";
// New words (sweep review, 2026-12-09), for the founder's list
/** The connection dropped after the payment was sent: whether it went through is not known yet. */
const NOT_KNOWN =
  "We couldn't confirm your payment yet. If it went through, your hours will show here in a few minutes.";
/** A bank debit is processing: the hours come once it clears. */
const BANK_CLEARING =
  "Your bank payment is on its way. Your hours will show here once it clears, in 1 to 2 business days.";

export default function Pay({
  onPaid,
  onClose,
}: {
  onPaid: (hours: number) => void;
  onClose: () => void;
}) {
  const [count, setCount] = useState(1);
  const [state, setState] = useState<"loading" | "ready" | "paying" | "told" | "done">("loading");
  const [card, setCard] = useState<Card | null>(null);
  const [oneTap, setOneTap] = useState(false);
  const [more, setMore] = useState(false);
  const [bad, setBad] = useState("");
  /** Counts the presses of Try again after a payment that did not load. */
  const [tries, setTries] = useState(0);
  /** The payment went through but adds no hours here (yet): said plainly, never as a failure, and
   *  the sheet does not offer to pay again. */
  const [told, setTold] = useState("");
  const [got, setGot] = useState(0);
  const cents = hoursPriceCents(count);
  const total = useCount(cents / 100, 2);
  const saving = hoursSavingCents(count);
  const better = sameForMore(count);

  const sheet = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const express = useRef<HTMLDivElement>(null);
  const fields = useRef<HTMLDivElement>(null);
  const party = useRef<HTMLDivElement>(null);
  const opened = useRef<Opened | null>(null);
  const elements = useRef<StripeElements | null>(null);
  const want = useRef(1);
  /** The hours the payment is set to on the server: what a wallet or a card would charge. */
  // 0 until the server confirms the amount for this opening: a payment kept from an earlier
  // opening may still be set to other hours (picked 5, closed, reopened on 1)
  const kept = useRef(0);
  /** A press of Pay already on its way: a second press makes no second payment. */
  const busy = useRef(false);
  /** The way chosen under "More ways to pay" (Stripe's type, e.g. us_bank_account). */
  const method = useRef("");
  /** A wallet's own sheet is open: the hours wait until it is paid or closed. */
  const [walletOpen, setWalletOpen] = useState(false);
  const paid = useRef(onPaid);
  const close = useRef(onClose);
  useEffect(() => {
    paid.current = onPaid;
    close.current = onClose;
  });

  const leave = () => {
    if (calm() || !sheet.current) return close.current();
    gsap.to(shade.current, { opacity: 0, duration: 0.25 });
    gsap.to(sheet.current, {
      y: 40,
      opacity: 0,
      duration: 0.2,
      ease: "power2.out",
      onComplete: () => close.current(),
    });
  };

  /** A press outside. The second tap of a double tap on "Add hours" lands here: it closes nothing. */
  const outside = () => {
    if (performance.now() - rose.current > 400) leave();
  };

  // the sheet rises; Escape closes it
  const rose = useRef(0);
  useEffect(() => {
    rose.current = performance.now();
    if (!calm() && sheet.current) {
      gsap.fromTo(shade.current, { opacity: 0 }, { opacity: 1, duration: 0.3 });
      gsap.fromTo(
        sheet.current,
        { y: 60, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.5, ease: "expo.out" }
      );
    }
    const key = (e: KeyboardEvent) => e.key === "Escape" && leave();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  // paid: it is checked with the server, the hours are added, and the sheet celebrates
  /** `known`: Stripe said it went through. Without that, only the server's word counts. */
  const finish = async (status?: string, bank = false, known = true) => {
    const id = opened.current?.intentId ?? "";
    const res = await fetch(`/api/schedule/hours?intent=${encodeURIComponent(id)}`).catch(
      () => null
    );
    const body = (res?.ok ? await res.json().catch(() => ({})) : {}) as {
      paid?: boolean;
      hours?: number;
      /** What the server says instead of "hours added": a refusal. */
      said?: string;
      pending?: boolean;
    };
    if (body.said) {
      setState("ready");
      return setBad(body.said);
    }
    // Stripe has already said the payment went through (finish runs only then). Paid but not
    // settled, or our own check that failed to answer: never "nothing was charged", never "hours
    // added". The hours arrive with Stripe's webhook.
    // Stripe gave no status and our server cannot confirm it: not known, never "did not go through"
    if (!known && !body.pending && !body.paid) {
      setState("ready");
      return setBad(NOT_KNOWN);
    }
    if (body.pending || !res?.ok || !body.paid || !body.hours) {
      ready = null;
      setState("told");
      // a bank debit sits in processing for 1 to 2 business days (founder, ACH); a card or a
      // wallet settles in minutes
      return setTold(
        status === "processing" && bank
          ? BANK_CLEARING
          : "Your payment went through. Your hours will show here in a few minutes."
      );
    }
    ready = null;
    setGot(body.hours);
    setState("done");
    paid.current(body.hours);
    window.setTimeout(leave, 3400);
  };
  useEffect(() => {
    if (state === "done" && party.current)
      confetti(party.current, { look: "calendar", pieces: 44 });
  }, [state]);

  // On a test key Stripe pins its own developer badge to the bottom right of the screen, over
  // "More ways to pay" on a phone. Customers never see it (it does not exist on a live key); it is
  // put out of the way here so the sheet can be looked at as they will see it.
  useEffect(() => {
    const hide = () => {
      for (const frame of document.querySelectorAll<HTMLElement>("iframe")) {
        if (sheet.current?.contains(frame)) continue;
        const box = frame.getBoundingClientRect();
        const small = box.width > 0 && box.width < 260 && box.height < 90;
        const corner = box.bottom > window.innerHeight - 100 && box.right > window.innerWidth - 300;
        if (small && corner && /stripe/i.test(frame.getAttribute("name") ?? ""))
          frame.style.display = "none";
      }
    };
    const timer = window.setInterval(hide, 400);
    const stop = window.setTimeout(() => window.clearInterval(timer), 8000);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(stop);
    };
  }, []);

  const settled = (
    error:
      | {
          message?: string;
          type?: string;
          code?: string;
          payment_intent?: { status?: string };
        }
      | undefined,
    status: string | undefined,
    bank = false
  ) => {
    // pressed again after "We couldn't confirm": the payment had gone through, so it is checked
    // with the server instead of showing Stripe's own words
    // (only when Stripe says it went through or is settling: a payment cancelled by hand did not)
    if (error?.code === "payment_intent_unexpected_state") {
      const was = error.payment_intent?.status;
      if (was === "succeeded" || was === "processing") return finish(was, bank);
      if (!was) return finish(undefined, bank, false);
      setState("ready");
      return setBad("The payment did not go through.");
    }
    // the connection dropped after the payment was sent: it may have gone through. Pay stays open
    // (the same payment is used again, so it cannot be charged twice) and the sheet says so.
    if (error?.type === "api_connection_error") {
      setState("ready");
      return setBad(NOT_KNOWN);
    }
    if (error || (status && status !== "succeeded" && status !== "processing")) {
      setState("ready");
      return setBad(error?.message || "The payment did not go through.");
    }
    return finish(status, bank);
  };
  /** A confirm that threw (the network): the outcome is not known yet. */
  const lost = () => ({ error: { type: "api_connection_error" }, paymentIntent: undefined });

  // Stripe's buttons and fields are placed in the sheet
  const { isLoaded, userId } = useAuth();
  useEffect(() => {
    if (!isLoaded) return;
    let live = true;
    const place = async () => {
      const at = await opening(userId ?? "-");
      if (!live) return;
      opened.current = at;
      setCard(at.card);
      const dark = !sheet.current?.closest('[data-kp-mode="light"]');
      const group = at.stripe.elements({
        clientSecret: at.clientSecret,
        appearance: look(dark),
        fonts: [
          {
            cssSrc:
              "https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@600;700;800&display=swap",
          },
        ],
      });
      elements.current = group;
      // on a phone Apple Pay and Google Pay are offered wherever the browser can; on a wide
      // screen Apple Pay is left out (founder: "on desktop, Apple Pay is probably not what I would
      // want to push")
      const phone = window.matchMedia("(max-width: 719px), (pointer: coarse)").matches;
      const one = group.create("expressCheckout", {
        buttonHeight: 52,
        paymentMethods: {
          applePay: phone ? "always" : "never",
          googlePay: "always",
          link: "auto",
          amazonPay: "never",
        },
      });
      let answered = false;
      const settle = (any: boolean) => {
        if (answered || !live) return;
        answered = true;
        setOneTap(any);
        // no card on file and no one-tap way here: the card form opens by itself
        if (!any && !at.card) setMore(true);
        setState("ready");
      };
      one.on("ready", (e) => settle(Object.values(e.availablePaymentMethods ?? {}).some(Boolean)));
      // the wallet's sheet shows the amount set on the payment, so it opens only once the hours
      // on screen are the hours set: a change still waiting is sent now, and waited for (Stripe
      // gives the click one second)
      one.on("click", (e) => {
        setWalletOpen(true);
        void (async () => {
          if (timer.current) {
            window.clearTimeout(timer.current);
            timer.current = 0;
            void amount(want.current);
          } else if (kept.current !== want.current && sending === 0) {
            // the last try failed (on opening, say) and nothing is on its way: try once more now
            void amount(want.current);
          }
          const set = await Promise.race([
            changing.catch(() => false),
            new Promise<boolean>((done) => window.setTimeout(() => done(false), 900)),
          ]);
          if (set && kept.current === want.current) return e.resolve();
          e.reject();
          setWalletOpen(false);
          setBad("That amount could not be set. Try again.");
        })();
      });
      one.on("cancel", () => setWalletOpen(false));
      one.on("confirm", async (e) => {
        setWalletOpen(false);
        // the hours changed while the wallet was open: nothing is charged
        if (kept.current !== want.current || busy.current) {
          e.paymentFailed({ reason: "fail" });
          return setBad("That amount could not be set. Try again.");
        }
        busy.current = true;
        try {
          setState("paying");
          setBad("");
          const { error, paymentIntent } = await at.stripe
            .confirmPayment({
              elements: group,
              clientSecret: at.clientSecret,
              confirmParams: { return_url: window.location.href },
              redirect: "if_required",
            })
            .catch(lost);
          await settled(error, paymentIntent?.status);
        } finally {
          busy.current = false;
        }
      });
      if (express.current) one.mount(express.current);
      // the ways most people pay come first in the list
      const all = group.create("payment", {
        layout: "accordion",
        paymentMethodOrder: [
          "card",
          "apple_pay",
          "google_pay",
          "link",
          "cashapp",
          "klarna",
          "affirm",
          "afterpay_clearpay",
          "amazon_pay",
          "us_bank_account",
        ],
      });
      all.on("change", (e) => {
        method.current = e.value.type;
      });
      if (fields.current) all.mount(fields.current);
      window.setTimeout(() => settle(false), 3500);
      // the hours on screen, set on the payment every time the sheet opens (also 1: a payment
      // kept from an earlier opening may be set to other hours)
      void amount(want.current);
    };
    place().catch((e: unknown) => {
      ready = null;
      if (!live) return;
      setState("ready");
      setBad(e instanceof Error ? e.message : "The payment could not be opened.");
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, userId, tries]);

  // how many hours: the same payment is changed, so nothing reloads
  const timer = useRef(0);
  /** Sets the payment's amount; false when it could not be set (then nothing may be charged). */
  const amount = (hours: number) => {
    const run = async () => {
      const at = opened.current;
      if (!at) return false;
      // a change that never answers counts as not set after 10 s, and frees the queue
      const stop = new AbortController();
      const late = window.setTimeout(() => stop.abort(), CHANGE_MS);
      const res = await fetch("/api/schedule/hours", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intentId: at.intentId, hours }),
        signal: stop.signal,
      })
        .catch(() => null)
        .finally(() => window.clearTimeout(late));
      if (!res?.ok) {
        // the server may have applied it before the answer was lost: the amount is not known now,
        // so the wallet or Pay must set it again first
        kept.current = 0;
        setBad("That amount could not be set. Try again.");
        return false;
      }
      kept.current = hours;
      // a failed refresh of Stripe's own fields must not leave the sheet stuck: the amount is set
      await Promise.resolve()
        .then(() => elements.current?.fetchUpdates())
        .catch(() => undefined);
      return true;
    };
    const once = async () => {
      try {
        return await run();
      } finally {
        sending -= 1;
      }
    };
    sending += 1;
    changing = changing.then(once, once);
    return changing;
  };
  const pick = (hours: number) => {
    const next = Math.min(HOURS_MAX, Math.max(1, hours));
    setBad("");
    setCount(next);
    want.current = next;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = 0;
      void amount(next);
    }, 220);
  };

  /** Pays with the card on file, or with whatever was filled in under "More ways to pay". */
  const pay = async (how: "card" | "fields") => {
    const at = opened.current;
    if (!at || state !== "ready" || busy.current) return;
    busy.current = true;
    try {
      await paying(at, how);
    } finally {
      busy.current = false;
    }
  };
  const paying = async (at: Opened, how: "card" | "fields") => {
    setState("paying");
    setBad("");
    // a change of hours still on its way is waited for, so the price charged is the one shown
    window.clearTimeout(timer.current);
    timer.current = 0;
    // the price on screen could not be set: stop, rather than charge the amount set before
    if (!(await amount(want.current))) return setState("ready");
    if (how === "card" && card) {
      const { error, paymentIntent } = await at.stripe
        .confirmCardPayment(at.clientSecret, { payment_method: card.id })
        .catch(lost);
      return settled(error, paymentIntent?.status);
    }
    const group = elements.current;
    if (!group) return setState("ready");
    const checked = await group.submit();
    if (checked.error) {
      setState("ready");
      return setBad(checked.error.message || "Check the details and try again.");
    }
    const { error, paymentIntent } = await at.stripe
      .confirmPayment({
        elements: group,
        clientSecret: at.clientSecret,
        confirmParams: { return_url: window.location.href },
        redirect: "if_required",
      })
      .catch(lost);
    return settled(error, paymentIntent?.status, method.current === "us_bank_account");
  };

  const shell = typeof document === "undefined" ? null : document.querySelector(".kp-shell");
  if (!shell) return null;
  // once a payment has gone through ("told"), the sheet only says so: no hours to pick, no way to pay
  // again, and no error left from a change of hours still on its way (Stripe's own fields stay
  // mounted, hidden)
  const isTold = state === "told";
  const hiddenWays = state === "loading" || isTold || (!!card && !more) || !oneTap;
  return createPortal(
    <div className={styles.pay}>
      <div className={styles.shade} ref={shade} onClick={outside} />
      <div
        className={styles.sheet}
        ref={sheet}
        role="dialog"
        aria-modal="true"
        aria-label="Add hours"
        data-state={state}
      >
        {state === "done" ? (
          <div className={styles.done} role="status" ref={party}>
            <Buddy size={112} cheer={1} />
            <b>
              {got} {got === 1 ? "hour" : "hours"} added
            </b>
            <div className={styles.fresh} aria-hidden="true">
              {Array.from({ length: Math.min(got, 20) }, (_, i) => (
                <i key={i} style={{ "--i": i } as React.CSSProperties} />
              ))}
              {got > 20 && <span>+{got - 20}</span>}
            </div>
          </div>
        ) : (
          <>
            <h2>Add hours</h2>
            {!isTold && (
              <>
                <div className={styles.quick} role="group" aria-label="How many hours">
                  {QUICK.map((n, i) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={count === n}
                      data-n={i}
                      disabled={state === "paying" || walletOpen}
                      onClick={(e) => {
                        press(e.currentTarget);
                        pick(n);
                      }}
                    >
                      <b>{n}</b>
                      <small>{n === 1 ? "hour" : "hours"}</small>
                    </button>
                  ))}
                </div>
                <div className={styles.fine}>
                  <div className={styles.stepper}>
                    <button
                      type="button"
                      aria-label="One hour fewer"
                      disabled={count <= 1 || state === "paying" || walletOpen}
                      onClick={() => pick(count - 1)}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        width="20"
                        height="20"
                        fill="none"
                        stroke="currentColor"
                        aria-hidden="true"
                      >
                        <path d="M6 12h12" />
                      </svg>
                    </button>
                    <span aria-live="polite">
                      {count} {count === 1 ? "hour" : "hours"}
                    </span>
                    <button
                      type="button"
                      aria-label="One hour more"
                      disabled={count >= HOURS_MAX || state === "paying" || walletOpen}
                      onClick={() => pick(count + 1)}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        width="20"
                        height="20"
                        fill="none"
                        stroke="currentColor"
                        aria-hidden="true"
                      >
                        <path d="M6 12h12M12 6v12" />
                      </svg>
                    </button>
                  </div>
                  <p className={styles.total}>
                    {total.toLocaleString("en-US", {
                      style: "currency",
                      currency: "USD",
                      minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
                    })}
                    {saving > 0 && <small>Save {dollars(saving)}</small>}
                  </p>
                </div>
                {better && (
                  <button type="button" className={styles.nudge} onClick={() => pick(better)}>
                    {better} hours cost the same. Get {better}
                  </button>
                )}
              </>
            )}

            {state === "loading" && (
              <div className={styles.wait} role="status" aria-label="Loading" />
            )}
            {card && state !== "loading" && !isTold && (
              <div className={styles.onFile}>
                <button
                  type="button"
                  className={styles.go}
                  disabled={state !== "ready"}
                  onClick={() => pay("card")}
                >
                  {state === "paying" ? "Paying" : `Pay ${dollars(cents)}`}
                </button>
                <small>
                  {BRAND[card.brand] ?? "Card"} ending {card.last4}
                </small>
              </div>
            )}
            <div className={styles.express} ref={express} data-off={hiddenWays ? "" : undefined} />
            {state !== "loading" && !isTold && !more && (oneTap || card) && (
              <button type="button" className={styles.other} onClick={() => setMore(true)}>
                More ways to pay
              </button>
            )}
            <div className={styles.all} hidden={!more || isTold}>
              <div ref={fields} />
              <button
                type="button"
                className={card ? styles.second : styles.go}
                disabled={state !== "ready"}
                onClick={() => pay("fields")}
              >
                {state === "paying" ? "Paying" : `Pay ${dollars(cents)}`}
              </button>
            </div>
            {bad && !isTold && (
              <p className={styles.bad} role="alert">
                {bad}
              </p>
            )}
            {bad === NOT_LOADED && !isTold && (
              <button
                type="button"
                className={styles.other}
                onClick={() => {
                  setBad("");
                  setState("loading");
                  setTries((n) => n + 1);
                }}
              >
                Try again
              </button>
            )}
            {told && (
              <p className={styles.told} role="status">
                {told}
              </p>
            )}
          </>
        )}
      </div>
    </div>,
    shell
  );
}
