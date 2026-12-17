"use client";

/*
 * A new card, typed into Stripe's own card fields, so a card number never touches Karman's site.
 * actionCardSetup opens a set-up for this student's own customer; Save confirms it in Stripe's
 * frame, then actionCardSaved checks it with Stripe on the server and makes it the plan's card
 * (src/lib/portal/billing-actions.ts). Nothing is charged, except on a plan whose last payment
 * failed: there the button says "Save and pay $X now", and the server pays that open payment.
 */
import { loadStripe, type Stripe, type StripeElements } from "@stripe/stripe-js";
import { useEffect, useRef, useState } from "react";
import { actionCardSaved, actionCardSetup } from "@/lib/portal/billing-actions";
import type { DuePaid } from "@/lib/portal/billing-actions";
import type { BillingCard } from "@/lib/portal/billing-model";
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
  dark,
  dueCents,
  onSaved,
  onClose,
}: {
  dark: boolean;
  /** What a failed payment still owes, paid with this card on Save; null when nothing is owed. */
  dueCents: number | null;
  onSaved: (saved: { card: BillingCard | null; due: DuePaid; dueCents: number | null }) => void;
  onClose: () => void;
}) {
  const slot = useRef<HTMLDivElement>(null);
  const at = useRef<{ stripe: Stripe; elements: StripeElements } | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState<string | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    let live = true;
    (async () => {
      const opened = await actionCardSetup({}).catch(() => null);
      if (!live) return;
      if (!opened?.ok) return setBad(opened?.error ?? WORDS.cardNotOpened);
      const stripe = await loadStripe(opened.publishableKey).catch(() => null);
      if (!live) return;
      if (!stripe || !slot.current) return setBad(WORDS.cardNotOpened);
      const elements = stripe.elements({
        clientSecret: opened.clientSecret,
        appearance: look(dark),
        fonts: FONTS,
      });
      at.current = { stripe, elements };
      const fields = elements.create("payment", { layout: "tabs", wallets: { link: "never" } });
      fields.on("ready", () => live && setReady(true));
      fields.on("loaderror", () => live && setBad(WORDS.cardNotOpened));
      fields.mount(slot.current);
    })();
    return () => {
      live = false;
      at.current?.elements.getElement("payment")?.destroy();
      at.current = null;
    };
  }, [dark]);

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
      const saved = await actionCardSaved({ setupIntentId: setupIntent.id }).catch(() => null);
      if (!saved?.ok) return setBad(saved?.error ?? WORDS.cardNotSaved);
      onSaved({ card: saved.card, due: saved.due, dueCents: saved.dueCents });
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
        <button
          type="button"
          className={kit.go}
          disabled={!ready || busy}
          aria-busy={busy || undefined}
          onClick={() => void save()}
        >
          {dueCents ? WORDS.saveAndPay(money(dueCents)) : WORDS.saveCard}
        </button>
      </div>
    </div>
  );
}
