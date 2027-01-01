"use client";

// Our own checkout (founder, 2026-11-26), for a reserved cohort seat (/reserve/pay) and for a renewing
// plan (/checkout/pay). It is laid out the way Stripe's own checkout page is, in Karman's glass, type
// and colours, on the landscape:
//   - left, what is being bought: its name, the price, the lines of the bill with a subtotal, a
//     promotion code, and what it includes.
//   - right, the payment, top to bottom: the one-tap ways (Apple Pay, Google Pay, Link) in the shape of
//     our buttons with their own logos; "Or"; contact information (the account's email, and a mobile
//     number, filled in when we have it); the payment method as one list (card, bank, then the rest
//     under "More"); and the pay button.
// Stripe draws the one-tap buttons and the list of ways inside frames of its own, so card and bank
// details never touch this site; everything else here is ours. The buttons and the list are two
// checkouts for the same purchase (why: createReservationCheckoutSession), so a promotion code is put
// on both, and whichever is paid settles it (settle).
// The moment a payment is made the page shows "paid" itself (Paid.tsx): no wait, no page in between.
// Words: reserve-copy.ts (payPage). Styles: styles/pay.css.
import { CHECKOUT_NOTICES, afterRefusal, type CheckoutNotice } from "@/lib/checkout/notices";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LOAD_LIMIT, dropStripe, openStripe } from "@/lib/checkout/stripe-script";
import { sayDays } from "@/lib/dates/reader-day";
import { track } from "@/lib/analytics/client";
import { dialPhone, formatPhone, okPhone } from "@/lib/marketing/lead-rules";
import { PHONE_INPUT, tidyPhone } from "@/lib/marketing/typed-phone";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import Paid, { type PaidProps } from "./Paid";
import { billOf, money, type Actions, type Bill, type Session } from "./payBill";
import { FONTS, appearance } from "./payLook";
import { keepRefused, wasRefused } from "./payRefused";

const W = RESERVE.payPage;
/** The order of the list: the card and the bank in sight, the rest under "More". */
const ORDER = ["card", "us_bank_account", "klarna", "affirm", "cashapp", "amazon_pay"];
/** How long the page waits on anything to do with the one-tap buttons (Stripe answering about them, or
 *  their own checkout opening) before it goes on without them: the card list works on its own. */
const ONE_TAP_WAIT = 3500;
/** A payment pressed and not answered after this long: the page says it is still waiting. */
const SLOW = 15_000;
export interface PayStageProps {
  /** Which purchase this is, for the step counts only. */
  flow: "reserve" | "plan";
  /** Called with Stripe's finished checkout the moment a payment is made: records it at once. The
   *  mobile number Stripe took with it comes back when the paid screen shows it. */
  settle: (session: string) => Promise<{
    state: string;
    phone?: string;
    ended?: string | null;
    late?: true;
    said?: CheckoutNotice;
    /** A plan that starts with free days: they run, or the card had them before and was charged. */
    trial?: "running" | "charged";
  }>;
  /** Asked as a payment is pressed: false when this page may no longer take it (Private hours bought, or
   *  the seat paid, in another tab). The page then loads again, and says why. */
  payable?: (way: "list" | "tap") => Promise<boolean>;
  /** Under the page until it is paid. */
  below?: ReactNode;
  /** The checkout behind the list of ways to pay. */
  clientSecret: string;
  /** The checkout behind the one-tap buttons (Link, Apple Pay, Google Pay), or "" when there is none. */
  tapSecret: string;
  publishableKey: string;
  /** Back to where this was chosen. */
  back: string;
  title: string;
  /** "The 9-week cohort for the March 6 SAT", or the plan's name. */
  what: string;
  /** What is due today: "$995", or "$95" for a deposit. */
  amount: string;
  /** The full price beside it: "$995". */
  price: string;
  /** A renewing plan: how often the amount is paid ("a month"). */
  per?: string;
  /** A plan: its usual price in dollars, and the line read at the pay button: that it renews, how often, for
   *  {amount} and how to stop, or that it does not (trial/words.ts). */
  renews?: { price: number; line: string } | null;
  /** After a deposit: "Then 3 payments, every two weeks" and "$300 each". Null when paid in full. */
  later: { label: string; each: string } | null;
  /** What it includes, as short lines. */
  includes: readonly string[];
  /** The line under them: the guarantee, or that a plan can be cancelled. */
  promise: string;
  /** The account's email: where the receipt goes. */
  email: string;
  /** The mobile number we already have, or "". */
  phone: string;
  /** Whether a promotion code can be entered (not on a deposit). */
  promo: boolean;
  /** The two links in the sentence under the pay button: what paying agrees to. */
  legal: Record<"terms" | "privacy", { href: string; label: string }>;
  /** A problem above the payment, such as "your bank payment didn't go through": said in red. */
  notice?: string;
  /** Something to read before paying, such as a plan this payment ends: plain text, not a problem. */
  info?: string | null;
  /** A plan that starts with free days: nothing is due today. `steps` are the trial as a short
   *  timeline (today, the reminder, the first payment, {first} in its words); `go` and `going` are the button, `today`
   *  the word beside "$0", `under` the line right under the button ({amount}: the first payment). */
  trial?: {
    steps: { when: string; what: string }[];
    go: string;
    going: string;
    today: string;
    under: string;
    /** Once paid, when the card had its free trial before. */
    charged: string;
  } | null;
  /** What the "paid" screen shows once the payment is made. */
  paid: Omit<PaidProps, "state" | "note"> & { note?: string | null };
}

export default function PayStage(p: PayStageProps) {
  const express = useRef<HTMLDivElement>(null);
  const fields = useRef<HTMLDivElement>(null);
  const actions = useRef<Actions | null>(null);
  const tapActions = useRef<Actions | null>(null);
  const [ready, setReady] = useState(false);
  // days are said in the reader's own time zone once the page is open in their browser, in Central until then
  const [zone, setZone] = useState<string | undefined>("America/Chicago");
  useEffect(() => setZone(undefined), []);
  const [oneTap, setOneTap] = useState(true);
  const [way, setWay] = useState("card");
  const [bill, setBill] = useState<Bill | null>(null);
  // an American number comes back from Stripe as +1 and ten digits: shown the way it is typed here
  const [phone, setPhone] = useState(() => formatPhone(p.phone));
  const [phoneBad, setPhoneBad] = useState(false);
  const [coding, setCoding] = useState(false);
  const [code, setCode] = useState("");
  const [codeBad, setCodeBad] = useState("");
  const [applying, setApplying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  const [slow, setSlow] = useState(false);
  /** The payment did not load: Pay is off, and Try again opens it anew. `tries` counts the presses. */
  const [unopened, setUnopened] = useState(false);
  const [tries, setTries] = useState(0);
  const [done, setDone] = useState<{
    state: "paid" | "clearing";
    amount: string;
    phone: string;
    ended: string | null;
    /** Refused (no hours were added): why, said in place of "paid". */
    refused: CheckoutNotice | null;
    /** A package paid after the SAT day began: a plain receipt in place of the welcome. */
    late: boolean;
    /** What was charged and why, or when the first payment comes. */
    note: string | null;
  } | null>(null);

  /** The first payment of a plan with free days, less any code. */
  const firstOf = (b: Bill | null) => (b?.next != null ? money(b.next) : p.price);

  /** Stripe says the payment is made: settle it now and show it, with no page in between. */
  const finish = async (session: Session) => {
    const settled: Awaited<ReturnType<PayStageProps["settle"]>> = await p
      .settle(session.id)
      .catch(() => ({ state: "paid", phone: "" }));
    track("form_step", { form: p.flow, step: "pay-page", kind: "next" });
    // the address now names the checkout that was paid (the one-tap buttons have their own), so
    // opening it again says paid instead of offering the payment a second time
    if (p.flow === "plan") {
      const url = new URL(window.location.href);
      url.searchParams.set("s", session.id);
      window.history.replaceState(null, "", url);
    }
    const amount = money(session.total.total.minorUnitsAmount);
    setDone({
      state: settled.state === "clearing" ? "clearing" : "paid",
      amount,
      phone: settled.phone ? formatPhone(settled.phone) : phone,
      ended: "ended" in settled ? (settled.ended ?? null) : null,
      refused: "said" in settled ? (settled.said ?? null) : null,
      late: "late" in settled && settled.late === true,
      note:
        settled.trial === "running"
          ? sayDays(p.paid.note?.replace("{first}", firstOf(billOf(session))) ?? "") || null
          : settled.trial === "charged"
            ? (p.trial?.charged.replace("{amount}", firstOf(billOf(session))) ?? null)
            : p.trial || settled.state === "clearing"
              ? null
              : (p.paid.note?.replace("{amount}", amount) ?? null),
    });
  };

  const reopen = () => {
    keepRefused(p.amount);
    window.location.reload();
  };

  /** Whether to go on and charge. A page that may no longer be paid loads again; an answer that never
   *  came charges nothing and says so. */
  const mayPay = async (way: "list" | "tap"): Promise<boolean> => {
    if (!p.payable) return true;
    const open = await Promise.race([
      p.payable(way).catch(() => null),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), SLOW)),
    ]);
    if (open) return true;
    if (open === false) {
      reopen();
    } else {
      setBusy(false);
      setBad(W.errors.unasked);
    }
    return false;
  };

  /** A payment that did not go through. Pressed on two pages at once, only one is taken: this one then loads again and
   *  says it is paid, never a dead "Pay" button. Any other reason is said at the button. */
  const notPaid = async (
    error: { message?: string; code?: string | null },
    way: "list" | "tap"
  ) => {
    const gone = async () => (await p.payable?.(way).catch(() => null)) === false;
    const declined = error.code === "paymentFailed";
    if (await gone()) return reopen();
    // the other page's payment is written a moment after it is taken
    if (!declined && p.payable) {
      await new Promise((resolve) => setTimeout(resolve, 2500));
      if (await gone()) return reopen();
    }
    setBusy(false);
    setBad(error.message || W.errors.pay);
    track("form_step", { form: p.flow, step: "pay-page", kind: "error" });
  };

  useEffect(() => {
    let live = true;
    if (tries === 0) track("form_step", { form: p.flow, step: "pay-page", kind: "view" });
    // the payment column shows nothing but the shimmer until it is ready, so a failure must end the
    // wait too, or its message stays hidden (a browser that blocks Stripe would wait for ever)
    const fail = () => {
      clearTimeout(limit);
      actions.current = null;
      setUnopened(true);
      setOneTap(false); // no empty one-tap slot and "Or" above the message
      setReady(true);
      setBad(W.errors.load);
    };
    // Stripe's script or its checkout may never answer at all (a request left hanging): give up after
    // LOAD_LIMIT and say so. Far longer than the 3.5 s one-tap wait below, which only drops the
    // one-tap buttons; this one drops the payment, so it waits out any load that is slow but working.
    let gaveUp = false;
    let tapLimit: ReturnType<typeof setTimeout> | undefined;
    const limit = setTimeout(() => {
      gaveUp = true;
      dropStripe();
      if (live) fail();
    }, LOAD_LIMIT);
    const open = async () => {
      const js = p.publishableKey ? await openStripe(p.publishableKey) : null;
      if (!live || gaveUp) return;
      if (!js) return fail();
      const dark = document.getElementById("ks")?.dataset.mode === "dark";
      const start = async (clientSecret: string) => {
        const checkout = js.initCheckoutElementsSdk({
          clientSecret,
          elementsOptions: { appearance: appearance(dark), fonts: FONTS },
        });
        const got = await checkout.loadActions();
        return got.type === "success" ? { checkout, actions: got.actions } : null;
      };
      const opening = start(p.clientSecret);
      const tapping = p.tapSecret ? start(p.tapSecret).catch(() => null) : null;
      const main = await opening;
      if (!live || gaveUp) return;
      if (!main) return fail();
      clearTimeout(limit);
      // the one-tap checkout gets ONE_TAP_WAIT more, then the card list opens without the buttons
      const tap = await Promise.race([
        tapping,
        new Promise<null>((resolve) => (tapLimit = setTimeout(() => resolve(null), ONE_TAP_WAIT))),
      ]);
      clearTimeout(tapLimit);
      if (!live) return;
      const { checkout } = main;
      actions.current = main.actions;
      tapActions.current = tap?.actions ?? null;
      setBill(billOf(main.actions.getSession()));
      checkout.on("change", (session) => {
        if (live) setBill(billOf(session));
      });

      let answered = false;
      const settle = (any: boolean) => {
        if (answered || !live) return;
        answered = true;
        // none of the one-tap ways is offered on this device: the list below is all there is to show
        setOneTap(any);
        setReady(true);
      };
      if (tap) {
        // The one-tap ways. Apple Pay and Google Pay are asked for everywhere they can work: in
        // Safari, and in Chrome and other browsers too, where Apple Pay shows a code to scan with an
        // iPhone (Stripe only offers that when it is asked for: "always").
        type OneTap = Parameters<typeof checkout.createExpressCheckoutElement>[0];
        const logo = dark ? "white" : "black";
        const one = tap.checkout.createExpressCheckoutElement({
          buttonHeight: 55,
          buttonType: { applePay: "plain", googlePay: "plain" },
          buttonTheme: { applePay: logo, googlePay: logo },
          paymentMethods: { applePay: "always", googlePay: "always", link: "auto" },
        } as unknown as OneTap);
        // Stripe says which buttons it can show here, or nothing when there are none
        // (the event is newer than the installed type definitions)
        type Ways = {
          availablePaymentMethods?: Record<string, boolean> | null;
          paymentMethods?: Record<string, boolean> | null;
        };
        const heard = (e: Ways) =>
          settle(Object.values(e.availablePaymentMethods ?? e.paymentMethods ?? {}).some(Boolean));
        const listen = one as unknown as { on: (name: string, heard: (e: Ways) => void) => void };
        listen.on("ready", heard);
        listen.on("availablepaymentmethodschange", heard);
        one.on("confirm", async (event) => {
          setBusy(true);
          setBad("");
          track("form_step", { form: p.flow, step: "pay-page", kind: "choice", value: "one-tap" });
          if (!(await mayPay("tap"))) return event.paymentFailed({ reason: "fail" });
          const result = await tap.actions.confirm({
            expressCheckoutConfirmEvent: event,
            redirect: "if_required",
          });
          if (result.type === "error") return notPaid(result.error, "tap");
          await finish(result.session);
        });
        if (express.current) one.mount(express.current);
      } else settle(false);

      // the list of ways: Stripe draws each row with its own logo, and the fields of the one picked
      type List = Parameters<typeof checkout.createPaymentElement>[0];
      const list = checkout.createPaymentElement({
        layout: {
          type: "accordion",
          defaultCollapsed: false,
          radios: "always",
          spacedAccordionItems: true,
          // a trial page keeps to the card, with the other ways one press away under "More"
          visibleAccordionItemsCount: p.trial ? 1 : 2,
        },
        paymentMethodOrder: ORDER,
        // Apple Pay and Google Pay are the buttons above, not rows here as well
        wallets: { applePay: "never", googlePay: "never" },
      } as unknown as List);
      list.on("change", (e) => {
        const picked = (e as { value?: { type?: string } }).value?.type;
        if (picked && live) setWay(picked);
      });
      if (fields.current) list.mount(fields.current);
      // Stripe says nothing at all when no one-tap way is available: do not leave the page waiting on it
      setTimeout(() => settle(false), ONE_TAP_WAIT);
    };
    // anything Stripe refuses while its fields are set up is said on the page, never left as a blank card
    open().catch((e) => {
      console.error("[pay] could not open the payment fields", e);
      if (live && !gaveUp) fail();
    });
    return () => {
      live = false;
      clearTimeout(limit);
      clearTimeout(tapLimit);
    };
    // the checkout is opened once for the page, and again on Try again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.clientSecret, p.tapSecret, p.publishableKey, tries]);

  // why a payment did not go through sits under the button, on a phone past the bottom of the screen:
  // brought up, or a declined card looks like a button that does nothing
  const why = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if ((bad || slow) && ready) why.current?.scrollIntoView?.({ block: "nearest" });
  }, [bad, slow, ready]);

  // the page that came in place of one whose payment was refused says so at the button, where the press was made
  useEffect(() => {
    const was = wasRefused();
    if (was === null) return;
    const price = was !== p.amount && W.errors.price.replace("{amount}", p.amount);
    setBad([W.errors.changed, price, p.info].filter(Boolean).join(" "));
    // once, as the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // a phone that lost its signal shows a button that turns for ever: said, and never as "pay again"
  useEffect(() => {
    if (!busy) return;
    const wait = setTimeout(() => setSlow(true), SLOW);
    return () => {
      clearTimeout(wait);
      setSlow(false);
    };
  }, [busy]);

  // "paid" takes the payment's place: read from its top, not from where the button was
  useEffect(() => {
    if (done) window.scrollTo({ top: 0, behavior: "instant" });
  }, [done]);

  const retry = () => {
    setBad("");
    setUnopened(false);
    setOneTap(true);
    setReady(false);
    setTries((n) => n + 1);
  };

  async function pay() {
    const go = actions.current;
    if (busy || !go) return;
    if (!okPhone(phone)) {
      setPhoneBad(true);
      return document.getElementById("co-phone")?.focus();
    }
    setBusy(true);
    setBad("");
    if (!(await mayPay("list"))) return;
    const result = await go.confirm({ redirect: "if_required", phoneNumber: dialPhone(phone) });
    // a way that leaves the site (a pay-later plan, a wallet) comes back to this page, which then
    // shows "paid"; a card is settled right here
    if (result.type === "error") return notPaid(result.error, "list");
    await finish(result.session);
  }

  async function applyCode() {
    const go = actions.current;
    const typed = code.trim();
    if (!go || !typed || applying) return;
    setApplying(true);
    setCodeBad("");
    const result = await go.applyPromotionCode(typed).catch(() => null);
    // the one-tap buttons charge their own checkout, so the code goes on it too
    if (result?.type === "success")
      await tapActions.current?.applyPromotionCode(typed).catch(() => null);
    setApplying(false);
    if (result?.type !== "success") return setCodeBad(W.code.bad);
    track("form_step", { form: p.flow, step: "pay-page", kind: "choice", value: "code" });
    setBill(billOf(result.session));
    setCoding(false);
    setCode("");
  }
  async function removeCode() {
    const result = await actions.current?.removePromotionCode().catch(() => null);
    await tapActions.current?.removePromotionCode().catch(() => null);
    if (result?.type === "success") setBill(billOf(result.session));
  }

  if (done)
    return (
      <Paid
        {...p.paid}
        amount={done.amount}
        state={done.state}
        ended={done.ended}
        instead={done.refused ? CHECKOUT_NOTICES[done.refused] : null}
        late={done.late}
        note={done.note}
        next={done.refused ? afterRefusal(done.refused, p.paid.next) : p.paid.next}
      />
    );

  const total = bill ? money(bill.total) : p.trial ? money(0) : p.amount;
  const firstPayment = firstOf(bill);
  const said = (text: string) => sayDays(text.replace("{first}", firstPayment), zone);
  const usual = p.renews ? p.renews.price * 100 : null;
  // during free days a code takes nothing off today's $0: it comes off the first payment, and is shown all the same
  const off =
    bill?.discount || (p.trial && usual !== null && bill?.next != null ? usual - bill.next : 0);
  const cut = bill && (off > 0 || bill.code) ? bill : null;
  // what it renews for: a code can last for good; one for some months is followed by the usual price
  const again =
    bill?.lasts === "forever" && bill.next != null ? money(bill.next) : usual ? money(usual) : "";
  const renews = p.renews
    ? [
        typeof bill?.lasts === "number" ? W.code.lasts.replace("{months}", String(bill.lasts)) : "",
        p.renews.line.replace("{amount}", again),
      ]
        .filter(Boolean)
        .join(" ")
    : null;
  const named = (W.ways as Record<string, string>)[way];
  const label =
    way === "us_bank_account" && !p.trial
      ? W.payBank.replace("{amount}", total)
      : named
        ? W.payWith.replace("{way}", named)
        : p.trial
          ? p.trial.go
          : W.pay.replace("{amount}", total);

  return (
    <>
      <div className="gq-card co" data-ready={ready || undefined}>
        <aside className="co-sum">
          <a className="co-back" href={p.back}>
            {RESERVE.back}
          </a>
          <h1>{p.title}</h1>
          <p className="co-price">
            <span className="num">{p.trial ? money(0) : p.amount}</span>
            {p.trial ? <span>{p.trial.today}</span> : p.per ? <span>{p.per}</span> : null}
          </p>
          {p.trial ? (
            <ol className="co-steps">
              {p.trial.steps.map((step) => (
                <li key={step.when}>
                  <b>{said(step.when)}</b>
                  <span>{said(step.what)}</span>
                </li>
              ))}
            </ol>
          ) : null}
          <div className="co-bill">
            <p>
              <span>{p.what}</span>
              <span className="num">{p.price}</span>
            </p>
            {p.later ? (
              <>
                <p>
                  <span>{W.deposit}</span>
                  <span className="num">{p.amount}</span>
                </p>
                <p>
                  <span>{p.later.label}</span>
                  <span className="num">{p.later.each}</span>
                </p>
              </>
            ) : p.trial ? null : (
              <p>
                <span>{W.subtotal}</span>
                <span className="num">{bill ? money(bill.subtotal) : p.amount}</span>
              </p>
            )}
            {cut ? (
              <p className="co-cut">
                <span>
                  <button
                    type="button"
                    className="co-tag"
                    onClick={removeCode}
                    aria-label={W.code.remove.replace("{code}", cut.code ?? "")}
                  >
                    {cut.code}
                    <i aria-hidden="true" />
                  </button>
                  {cut.off ? <em>{W.code.off.replace("{percent}", String(cut.off))}</em> : null}
                </span>
                <span className="num">-{money(off)}</span>
              </p>
            ) : p.promo && coding ? (
              <form
                className="co-code"
                onSubmit={(e) => {
                  e.preventDefault();
                  void applyCode();
                }}
              >
                <input
                  autoFocus
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    setCodeBad("");
                  }}
                  aria-label={W.code.field}
                  placeholder={W.code.field}
                  aria-invalid={codeBad ? true : undefined}
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={40}
                />
                <button type="submit" data-busy={applying || undefined} disabled={!code.trim()}>
                  {W.code.apply}
                </button>
              </form>
            ) : p.promo ? (
              <button type="button" className="co-add" onClick={() => setCoding(true)}>
                {W.code.add}
              </button>
            ) : null}
            {codeBad && !cut ? (
              <p className="rs-msg co-msg" role="alert">
                {codeBad}
              </p>
            ) : null}
            {p.later || cut || !p.per || p.trial ? (
              <p className="co-total">
                <span>{W.total}</span>
                <span className="num">{total}</span>
              </p>
            ) : null}
            {cut && !p.trial && p.per && bill?.next != null && bill.next !== bill.total ? (
              <p className="co-then">
                {W.code.then.replace("{amount}", money(bill.next)).replace("{per}", p.per)}
              </p>
            ) : null}
          </div>
          <ul className="co-incl">
            {p.includes.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {p.promise ? <p className="co-promise">{p.promise}</p> : null}
        </aside>

        <section className="co-pay" aria-label={p.title}>
          {ready ? null : <i className="co-wait" role="status" aria-label={W.loading} />}
          {/* above every way to pay: the one-tap buttons finish the purchase on their own */}
          {p.info ? <p className="co-info">{p.info}</p> : null}
          <div className="co-fast" data-off={oneTap ? undefined : ""}>
            <div className="co-express" ref={express} />
            <p className="co-or">
              <span>{W.or}</span>
            </p>
          </div>

          <div className="co-part">
            <h2>{W.contact}</h2>
            <div className="co-group">
              <p className="co-row">
                <span>{W.email}</span>
                <b>{p.email}</b>
              </p>
              <label
                className="co-row"
                data-filled={phone ? true : undefined}
                data-bad={phoneBad || undefined}
              >
                <span>{W.phone}</span>
                <input
                  id="co-phone"
                  {...PHONE_INPUT}
                  required
                  value={phone}
                  aria-invalid={phoneBad || undefined}
                  aria-describedby={phoneBad ? "co-phone-msg" : undefined}
                  onChange={(e) => {
                    setPhone(tidyPhone(e.target, e.nativeEvent));
                    setPhoneBad(false);
                  }}
                  onBlur={() => setPhoneBad(Boolean(phone) && !okPhone(phone))}
                />
              </label>
            </div>
            {phoneBad ? (
              <p className="rs-msg co-msg" id="co-phone-msg" role="alert">
                {RESERVE.errors.phone}
              </p>
            ) : null}
          </div>

          <div className="co-part">
            <h2>{W.method}</h2>
            {p.notice ? (
              <p className="rs-msg co-msg" role="alert">
                {p.notice}
              </p>
            ) : null}
            <div className="co-fields" ref={fields} />
          </div>

          <button
            type="button"
            className="btn co-go"
            disabled={unopened}
            onClick={pay}
            data-busy={busy || undefined}
            suppressHydrationWarning
          >
            <span className="lb">{busy ? (p.trial?.going ?? W.paying) : label}</span>
          </button>
          {p.trial ? (
            <p className="co-under">{p.trial.under.replace("{amount}", firstPayment)}</p>
          ) : null}
          {renews ? <p className="co-under">{renews}</p> : null}
          {bad || slow ? (
            <p className="rs-msg rs-form-msg" role="alert" ref={why}>
              {bad || W.slow}
            </p>
          ) : null}
          {unopened ? (
            <button type="button" className="btn2 co-again" onClick={retry}>
              {W.again}
            </button>
          ) : null}
          <p className="co-legal">
            {/* "...agree to the {terms} and {privacy}.": the two links in their places */}
            {(p.trial ? W.agree.trial : W.agree.pay).split(/(\{\w+\})/).map((part, i) => {
              const link =
                part === "{terms}" ? p.legal.terms : part === "{privacy}" ? p.legal.privacy : null;
              return link ? (
                <a key={i} href={link.href} target="_blank" rel="noreferrer">
                  {link.label}
                </a>
              ) : (
                part
              );
            })}
          </p>
        </section>
      </div>
      {p.below}
    </>
  );
}
