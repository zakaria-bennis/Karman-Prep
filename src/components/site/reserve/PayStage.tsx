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
import { useEffect, useRef, useState } from "react";
import { LOAD_LIMIT, dropStripe, openStripe } from "@/lib/checkout/stripe-script";
import type { StripeCheckoutElementsSdk } from "@stripe/stripe-js";
import { deviceZone } from "@/lib/calls/times";
import { track } from "@/lib/analytics/client";
import { dialPhone, formatPhone, okPhone } from "@/lib/marketing/lead-rules";
import { PHONE_INPUT, tidyPhone } from "@/lib/marketing/typed-phone";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import Paid, { type PaidProps } from "./Paid";
import PayStudent, { studentGap, type StudentAsk, type StudentOf } from "./PayStudent";
import PaySummary from "./PaySummary";
import { billOf, money, type Bill, type CheckoutNow } from "./payBill";
import { FONTS, appearance } from "./payLook";

const W = RESERVE.payPage;
type Actions = Extract<
  Awaited<ReturnType<StripeCheckoutElementsSdk["loadActions"]>>,
  { type: "success" }
>["actions"];
type Session = CheckoutNow;
/** The order of the list: the card and the bank in sight, the rest under "More". */
const ORDER = ["card", "us_bank_account", "klarna", "affirm", "cashapp", "amazon_pay"];
/** The number as it is sent; "" when the one we have was left as it is (phoneHint). */
const sent = (typed: string) => (typed ? dialPhone(typed) : "");
/** How long the page waits on anything to do with the one-tap buttons (Stripe answering about them, or
 *  their own checkout opening) before it goes on without them: the card list works on its own. */
const ONE_TAP_WAIT = 3500;
export interface PayStageProps {
  /** Which purchase this is, for the step counts only. */
  flow: "reserve" | "plan";
  /** Called with Stripe's finished checkout the moment a payment is made: records it at once. The
   *  mobile number Stripe took with it comes back when the paid screen shows it. */
  settle: (
    session: string,
    phone: string
  ) => Promise<{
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
  payable?: (typed: {
    student: StudentOf | null;
    phone: string;
    zone: string;
  }) => Promise<boolean | { field?: "name" | "email"; said: string }>;
  /** The checkout behind the list of ways to pay. */
  clientSecret: string;
  /** The checkout behind the one-tap buttons (Link, Apple Pay, Google Pay), or "" when there is none. */
  tapSecret: string;
  publishableKey: string;
  /** Back to where this was chosen; "" when it was not chosen on the site. */
  back: string;
  /** Private hours a parent pays for: whose name and email are asked, between the contact information and the
   *  payment method (founder, 2026-12-30). */
  student?: StudentAsk;
  /** Once paid, straight on to `paid.next`, which says it is paid itself. A bank payment on its way still says so here. */
  straight?: boolean;
  /** The page is all this family has read about it, so a phone shows the list and the guarantee as well. */
  whole?: boolean;
  /** Taken off by the founder: "10% off" and "-$399". `price` is then the price before it. */
  off?: { label: string; cut: string } | null;
  title: string;
  /** "The 9-week cohort for the March 6 SAT", or the plan's name. */
  what: string;
  /** What is due today: "$995", or "$95" for a deposit. */
  amount: string;
  /** The full price beside it: "$995". */
  price: string;
  /** A renewing plan: how often the amount is paid ("a month"). */
  per?: string;
  /** After a deposit: "Then 3 payments, every two weeks" and "$300 each". Null when paid in full. */
  later: { label: string; each: string } | null;
  /** What it includes, as short lines. */
  includes: readonly React.ReactNode[];
  /** The line under them: the guarantee, or that a plan can be cancelled. */
  promise: string;
  /** The account's email: where the receipt goes. */
  email: string;
  /** The mobile number we already have, or "". */
  phone: string;
  /** The page is open to whoever holds its link, so the number we have is only hinted at ("•••• 0142"): left
   *  alone it stands, and typing another replaces it. */
  phoneHint?: string;
  /** Whether a promotion code can be entered (not on a deposit). */
  promo: boolean;
  /** The two links in the sentence under the pay button: what paying agrees to. */
  legal: Record<"terms" | "privacy", { href: string; label: string }>;
  /** A problem above the payment, such as "your bank payment didn't go through": said in red. */
  notice?: string;
  /** Something to read before paying, such as a plan this payment ends: plain text, not a problem. */
  info?: string | null;
  /** A plan that starts with free days: nothing is due today. `then` says what is charged after
   *  them and on which day; `go` and `going` are the button, `today` the word beside "$0". */
  /** A plan that starts with free days: nothing is due today. `steps` are the trial as a short
   *  timeline (today, the reminder, the first payment); `go` and `going` are the button, `today`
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
  paid: Omit<PaidProps, "state">;
}

export default function PayStage(p: PayStageProps) {
  const express = useRef<HTMLDivElement>(null);
  const fields = useRef<HTMLDivElement>(null);
  const actions = useRef<Actions | null>(null);
  const tapActions = useRef<Actions | null>(null);
  const [ready, setReady] = useState(false);
  const [oneTap, setOneTap] = useState(true);
  const [way, setWay] = useState("card");
  const [bill, setBill] = useState<Bill | null>(null);
  // an American number comes back from Stripe as +1 and ten digits: shown the way it is typed here
  const [phone, setPhone] = useState(() => formatPhone(p.phone));
  const [phoneBad, setPhoneBad] = useState(false);
  const [student, setStudent] = useState<StudentOf>(
    () => p.student?.first ?? { self: false, name: "", email: "" }
  );
  const [studentBad, setStudentBad] = useState<ReturnType<typeof studentGap>>(null);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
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

  /** Stripe says the payment is made: settle it now and show it, with no page in between. */
  const finish = async (session: Session) => {
    const settled: Awaited<ReturnType<PayStageProps["settle"]>> = await p
      .settle(session.id, sent(typed.current.phone))
      .catch(() => ({ state: "paid", phone: "" }));
    track("form_step", { form: p.flow, step: "pay-page", kind: "next" });
    // the address now names the checkout that was paid (the one-tap buttons have their own), so
    // opening it again says paid instead of offering the payment a second time
    if (p.flow === "plan") {
      const url = new URL(window.location.href);
      url.searchParams.set("s", session.id);
      window.history.replaceState(null, "", url);
    }
    if (p.straight && settled.state !== "clearing" && !("said" in settled && settled.said))
      return window.location.assign(p.paid.next);
    setDone({
      state: settled.state === "clearing" ? "clearing" : "paid",
      amount: money(session.total.total.minorUnitsAmount),
      phone: settled.phone ? formatPhone(settled.phone) : phone,
      ended: "ended" in settled ? (settled.ended ?? null) : null,
      refused: "said" in settled ? (settled.said ?? null) : null,
      late: "late" in settled && settled.late === true,
      note:
        settled.trial === "running"
          ? (p.paid.note ?? null)
          : settled.trial === "charged"
            ? (p.trial?.charged ?? null)
            : null,
    });
  };

  /** Whether everything a payment needs is there: the mobile number, and the student. When something is not, says
   *  what beside each and goes to the first. Read from refs, because the one-tap buttons are wired up once. */
  const typed = useRef({ phone, student });
  typed.current = { phone, student };
  const missing = p.student ? studentGap(student, p.student.w) : null;
  const phoneOk = (typedIn: string) => okPhone(typedIn) || (!!p.phoneHint && !typedIn);
  const whole = phoneOk(phone) && !missing;
  const filled = (): boolean => {
    const now = typed.current;
    const noPhone = !phoneOk(now.phone);
    const gap = p.student ? studentGap(now.student, p.student.w) : null;
    setPhoneBad(noPhone);
    setStudentBad(gap);
    const go = noPhone ? "co-phone" : gap ? `co-student-${gap.field}` : null;
    if (go) document.getElementById(go)?.focus();
    return !go;
  };

  /** Whether to go on and charge. A page that may no longer be paid loads again; an answer that never
   *  came charges nothing and says so. */
  const mayPay = async (): Promise<boolean> => {
    if (!p.payable) return true;
    const { phone: number, student: who } = typed.current;
    const open = await p
      .payable({ student: p.student ? who : null, phone: sent(number), zone: deviceZone() })
      .catch(() => null);
    if (open === true) return true;
    if (open && typeof open === "object") {
      setBusy(false);
      if (!open.field) {
        setBad(open.said);
        return false;
      }
      setStudentBad({ field: open.field, said: open.said });
      document.getElementById(`co-student-${open.field}`)?.focus();
      return false;
    }
    if (open === false) window.location.reload();
    else {
      setBusy(false);
      setBad(W.errors.pay);
    }
    return false;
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
          // every button in sight, two to a row where there is room: left to itself Stripe draws one row
          // and hides the rest in a menu, so a phone could show Link and no Apple Pay
          paymentMethodOrder: ["apple_pay", "google_pay", "link"],
          layout: { maxColumns: 2, overflow: "never" },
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
          // the cover over the buttons (below) asks first; nothing is charged without a number either way
          if (!filled()) return event.paymentFailed({ reason: "fail" });
          setBusy(true);
          setBad("");
          track("form_step", { form: p.flow, step: "pay-page", kind: "choice", value: "one-tap" });
          if (!(await mayPay())) return event.paymentFailed({ reason: "fail" });
          const result = await tap.actions.confirm({
            expressCheckoutConfirmEvent: event,
            redirect: "if_required",
          });
          if (result.type === "error") {
            setBusy(false);
            return setBad(result.error.message || W.errors.pay);
          }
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

  const again = () => {
    setBad("");
    setUnopened(false);
    setOneTap(true);
    setReady(false);
    setTries((n) => n + 1);
  };

  async function pay() {
    const go = actions.current;
    if (busy || !go) return;
    if (!filled()) return;
    setBusy(true);
    setBad("");
    if (!(await mayPay())) return;
    const result = await go.confirm({
      redirect: "if_required",
      ...(phone ? { phoneNumber: dialPhone(phone) } : {}),
    });
    // a way that leaves the site (a pay-later plan, a wallet) comes back to this page, which then
    // shows "paid"; a card is settled right here
    if (result.type === "error") {
      setBusy(false);
      setBad(result.error.message || W.errors.pay);
      return track("form_step", { form: p.flow, step: "pay-page", kind: "error" });
    }
    await finish(result.session);
  }

  async function applyCode(typed: string): Promise<boolean> {
    const result = await actions.current?.applyPromotionCode(typed).catch(() => null);
    // the one-tap buttons charge their own checkout, so the code goes on it too
    if (result?.type === "success")
      await tapActions.current?.applyPromotionCode(typed).catch(() => null);
    if (result?.type !== "success") return false;
    track("form_step", { form: p.flow, step: "pay-page", kind: "choice", value: "code" });
    setBill(billOf(result.session));
    return true;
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
  const firstPayment = bill?.next != null ? money(bill.next) : p.price;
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
    <div className="gq-card co" data-ready={ready || undefined}>
      <PaySummary p={p} bill={bill} total={total} onCode={applyCode} onRemove={removeCode} />

      <section className="co-pay" aria-label={p.title}>
        {ready ? null : <i className="co-wait" role="status" aria-label={W.loading} />}
        {/* above every way to pay: the one-tap buttons finish the purchase on their own */}
        {p.info ? <p className="co-info">{p.info}</p> : null}
        <div className="co-fast" data-off={oneTap ? undefined : ""}>
          <div className="co-tap">
            <div className="co-express" ref={express} inert={!whole} />
            {/* the founder calls every family who pays, and the hours are for somebody, so one tap needs both
                too (2026-12-30): until they are there, a press on these buttons goes to what is missing */}
            {whole ? null : (
              <button
                type="button"
                className="co-ask"
                aria-label={phoneOk(phone) ? missing?.said : RESERVE.errors.phone}
                onClick={filled}
              />
            )}
          </div>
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
              data-filled={phone || p.phoneHint ? true : undefined}
              data-bad={phoneBad || undefined}
            >
              <span>{RESERVE.names.phone}</span>
              <input
                id="co-phone"
                {...PHONE_INPUT}
                required={!p.phoneHint}
                placeholder={p.phoneHint}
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

        {p.student ? (
          <PayStudent
            ask={p.student}
            value={student}
            bad={studentBad}
            onChange={(next) => {
              setStudent(next);
              setStudentBad(null);
            }}
            onLeave={(field) => {
              const gap = studentGap(typed.current.student, p.student!.w);
              if (gap?.field === field && typed.current.student[field]) setStudentBad(gap);
            }}
          />
        ) : null}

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
        {bad ? (
          <p className="rs-msg rs-form-msg" role="alert">
            {bad}
          </p>
        ) : null}
        {unopened ? (
          <button type="button" className="btn2 co-again" onClick={again}>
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
  );
}
