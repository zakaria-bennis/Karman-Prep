"use client";

// Glass: the tints of the quiz's frosted glass (founder, 2026-11-17), a row of small panes of the
// real glass. One that is the student's is picked in a tap; one that is not shows its price, asks at
// the first tap and is bought, and put on, at the second (useSureTap.ts). Names, colors and the price are in src/lib/portal/glass-tints.ts.
// Every swatch keeps its size and its three lines whatever its state, so nothing moves on a press.
import { useState, type CSSProperties } from "react";
import { Coin } from "@/components/portal/Coin";
import {
  TINTS,
  TINT_PRICE,
  activeTint,
  ownsTint,
  tintGlass,
  type TintId,
} from "@/lib/portal/glass-tints";
import { actionBuyTint } from "@/lib/portal/reward-actions";
import { heldWith, markBought } from "./glassStore";
import styles from "./rewardsGlass.module.css";
import { setSetting, useSettings } from "./settingsStore";
import { say } from "./say";
import { useSureTap } from "./useSureTap";

export default function RewardsGlass({
  coins,
  onCoins,
  onUnsure,
  onRefused,
  passes,
  real,
}: {
  coins: number;
  onCoins: (coins: number) => void;
  /** The answer to a purchase was lost: the page says so and reads the balance again. */
  onUnsure: () => void;
  /** It was refused, as one bought in another tab is: what the account holds is read again. */
  onRefused: () => void;
  /** The passes the account holds: a bought tint is among them. */
  passes: Readonly<Record<string, number>>;
  /** A signed-in student, whose coins are really spent. */
  real: boolean;
}) {
  const picked = useSettings().glass;
  const [buying, setBuying] = useState<TintId | null>(null);
  const held = heldWith(passes);
  const sure = useSureTap<TintId>();
  const on = activeTint(picked, held);

  const put = (id: TintId) => {
    markBought(id);
    setSetting("glass", id);
  };
  const press = (id: TintId) => {
    if (ownsTint(id, held)) {
      if (id === on) return;
      setSetting("glass", id);
      return;
    }
    if (buying || coins < TINT_PRICE) return;
    onCoins(coins - TINT_PRICE);
    if (!real) return put(id);
    setBuying(id);
    void actionBuyTint({ id })
      .then((r) => {
        if (r.ok) {
          onCoins(r.coins);
          return put(id);
        }
        onCoins(coins);
        if (r.unsure) return onUnsure();
        onRefused();
        say(r.error);
      })
      .catch(() => {
        onCoins(coins);
        onUnsure();
      })
      .finally(() => setBuying(null));
  };

  return (
    <div className={styles.glass}>
      <h3>Glass</h3>
      {/* said, because nothing on this page changes when one is bought */}
      <p className={styles.where}>Colors the glass in your quizzes</p>
      <ul className={styles.tints}>
        {TINTS.map((t) => {
          const mine = ownsTint(t.id, held);
          const isOn = t.id === on;
          return (
            <li key={t.id}>
              <button
                type="button"
                className={styles.tint}
                aria-pressed={mine ? isOn : undefined}
                data-now={!mine || undefined}
                aria-label={
                  mine
                    ? `${t.name} glass${isOn ? ", on" : ""}`
                    : sure.asked === t.id
                      ? `Press again to buy ${t.name} glass for ${TINT_PRICE} coins`
                      : `Buy ${t.name} glass for ${TINT_PRICE} coins`
                }
                disabled={!mine && (coins < TINT_PRICE || buying !== null)}
                onClick={() => (mine ? press(t.id) : sure.tap(t.id, () => press(t.id)))}
                onBlur={sure.drop}
              >
                <span
                  className={styles.pane}
                  style={
                    {
                      "--day": tintGlass(t.id, "day", "panel"),
                      "--night": tintGlass(t.id, "night", "panel"),
                    } as CSSProperties
                  }
                  aria-hidden="true"
                >
                  <span>Aa</span>
                  {isOn && (
                    <svg className={styles.check} viewBox="0 0 16 16">
                      <path d="M3.5 8.4l3 3 6-6.6" />
                    </svg>
                  )}
                </span>
                <b>{t.name}</b>
                <small data-price={!mine || undefined}>
                  {isOn ? (
                    "On"
                  ) : mine ? (
                    "Owned"
                  ) : sure.asked === t.id ? (
                    "Tap to buy"
                  ) : (
                    <>
                      <Coin size={14} />
                      {TINT_PRICE.toLocaleString("en-US")}
                    </>
                  )}
                </small>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
