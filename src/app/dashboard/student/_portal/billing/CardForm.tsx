"use client";

/*
 * A new card, typed into Stripe's own card fields, so a card number never touches Karman's site.
 * On the design page the fields open without a set-up (Stripe's "deferred" mode, test key) and
 * Save only says what would happen; once a design is picked, Save confirms the set-up from
 * actionCardSetup and hands its id to actionCardSaved (src/lib/portal/billing-actions.ts).
 */
import { loadStripe, type StripeElements } from "@stripe/stripe-js";
import { useEffect, useRef, useState } from "react";
import { look } from "../stripeLook";
import styles from "../settings.module.css";
import own from "./billing.module.css";
import { WORDS } from "./words";

const FONTS = [
  {
    cssSrc: "https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@600;700;800&display=swap",
  },
];

export function CardForm({
  dark,
  onSave,
  onClose,
}: {
  dark: boolean;
  onSave: () => void;
  onClose: () => void;
}) {
  const slot = useRef<HTMLDivElement>(null);
  const group = useRef<StripeElements | null>(null);
  const [ready, setReady] = useState(false);
  const [bad, setBad] = useState(false);

  useEffect(() => {
    let live = true;
    const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";
    loadStripe(key)
      .then((stripe) => {
        if (!live || !stripe || !slot.current) return;
        const elements = stripe.elements({
          mode: "setup",
          currency: "usd",
          paymentMethodTypes: ["card"],
          appearance: look(dark),
          fonts: FONTS,
        });
        group.current = elements;
        const fields = elements.create("payment", { layout: "tabs", wallets: { link: "never" } });
        fields.on("ready", () => live && setReady(true));
        fields.mount(slot.current);
      })
      .catch(() => live && setBad(true));
    return () => {
      live = false;
      group.current?.getElement("payment")?.destroy();
    };
  }, [dark]);

  return (
    <div className={own.cardForm}>
      <div ref={slot} className={own.cardSlot} data-ready={ready || undefined} />
      {bad && <p className={own.small}>The card form didn&apos;t open. Try again in a moment.</p>}
      <div className={styles.pair}>
        <button type="button" className={styles.soft} onClick={onClose}>
          {WORDS.neverMind}
        </button>
        <button type="button" className={styles.go} disabled={!ready} onClick={onSave}>
          {WORDS.saveCard}
        </button>
      </div>
    </div>
  );
}
