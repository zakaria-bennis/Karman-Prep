"use client";

/*
 * A new card, typed into Stripe's own card fields, so a card number never touches Karman's site.
 * actionCardSetup opens a set-up for this student's own customer; Save confirms it in Stripe's
 * frame, then actionCardSaved checks it with Stripe on the server and makes it the plan's card
 * (src/lib/portal/billing-actions.ts). Nothing is charged, except on a plan whose last payment
 * failed: there the button says "Save and pay $X now", and the server pays that open payment.
 */
import type { Stripe, StripeElements } from "@stripe/stripe-js";
import { useEffect, useRef, useState } from "react";
import { LOAD_LIMIT, dropStripe, loadStripe } from "@/lib/checkout/stripe-script";
import { actionCardSaved, actionCardSetup } from "@/lib/portal/billing-actions";
import type { CardSaved, Owed } from "@/lib/portal/billing-actions";
import kit from "@/components/portal-kit/kit.module.css";
import { look } from "../stripeLook";
import styles from "../settings.module.css";
import own from "./billing.module.css";
import { WORDS, money } from "./words";

const FONTS = [
  {
    cssSrc: "https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@600;700;800&display=swap",
  },
];

export function CardForm({
  child,
  dark,
  due,
  onSaved,
  onClose,
}: {
  /** The connected student whose plan it is, from the parent portal; unset for the student's own. */
  child?: string;
  dark: boolean;
  /** The open payment the button names, paid with this card on Save; null when nothing is owed.
   *  The server pays it only if Stripe still has exactly this invoice and amount open. */
  due: Owed | null;
  onSaved: (saved: CardSaved) => void;
  onClose: () => void;
}) {
  const slot = useRef<HTMLDivElement>(null);
  const at = useRef<{ stripe: Stripe; elements: StripeElements } | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState<string | null>(null);
  /** Counts the presses of Try again after a form that did not open. */
  const [tries, setTries] = useState(0);
  const inFlight = useRef(false);

  useEffect(() => {
    let live = true;
    const end = () => {
      live = false;
      clearTimeout(limit);
      at.current?.elements.getElement("payment")?.destroy();
      at.current = null;
    };
    // the form did not open: what is left of it goes, and Try again starts afresh
    const fail = (why: string) => {
      if (!live) return;
      end();
      setReady(false);
      setBad(why);
    };
    // our own answer, Stripe's script or its fields may never come at all
    const limit = setTimeout(() => {
      dropStripe();
      fail(WORDS.cardNotOpened);
    }, LOAD_LIMIT);
    (async () => {
      const opened = await actionCardSetup(child ? { child } : {}).catch(() => null);
      if (!live) return;
      if (!opened?.ok) return fail(opened?.error ?? WORDS.cardNotOpened);
      const stripe = await loadStripe(opened.publishableKey).catch(() => null);
      if (!live) return;
      if (!stripe || !slot.current) return fail(WORDS.cardNotOpened);
      const elements = stripe.elements({
        clientSecret: opened.clientSecret,
        appearance: look(dark),
        fonts: FONTS,
      });
      at.current = { stripe, elements };
      const fields = elements.create("payment", { layout: "tabs", wallets: { link: "never" } });
      fields.on("ready", () => {
        if (!live) return;
        clearTimeout(limit);
        setReady(true);
      });
      fields.on("loaderror", () => fail(WORDS.cardNotOpened));
      fields.mount(slot.current);
    })().catch(() => fail(WORDS.cardNotOpened));
    return end;
  }, [dark, child, tries]);

  const save = async () => {
    const now = at.current;
    // one save at a time: a second tap while Stripe works does nothing
    if (!now || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setBad(null);
    try {
      const { error, setupIntent } = await now.stripe.confirmSetup({
        elements: now.elements,
        confirmParams: { return_url: window.location.href },
        redirect: "if_required",
      });
      // Stripe's own sentence says what is wrong with the card (declined, wrong number...)
      if (error || !setupIntent) return setBad(error?.message ?? WORDS.cardNotSaved);
      const saved = await actionCardSaved({
        setupIntentId: setupIntent.id,
        ...(due ? { pay: due } : {}),
        ...(child ? { child } : {}),
      }).catch(() => null);
      if (!saved?.ok) return setBad(saved?.error ?? WORDS.cardNotSaved);
      onSaved(saved);
    } catch {
      setBad(WORDS.cardNotSaved);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  return (
    <div className={own.cardForm}>
      <div ref={slot} className={own.cardSlot} data-ready={ready || undefined} />
      {bad && (
        <p className={own.small} role="alert">
          {bad}
        </p>
      )}
      <div className={styles.pair}>
        <button type="button" className={kit.quiet} disabled={busy} onClick={onClose}>
          {WORDS.neverMind}
        </button>
        {bad && !ready ? (
          <button
            type="button"
            className={kit.go}
            onClick={() => {
              setBad(null);
              setTries((n) => n + 1);
            }}
          >
            {WORDS.tryAgain}
          </button>
        ) : (
          <button
            type="button"
            className={kit.go}
            disabled={!ready || busy}
            aria-busy={busy || undefined}
            onClick={() => void save()}
          >
            {due ? WORDS.saveAndPay(money(due.cents)) : WORDS.saveCard}
          </button>
        )}
      </div>
    </div>
  );
}
