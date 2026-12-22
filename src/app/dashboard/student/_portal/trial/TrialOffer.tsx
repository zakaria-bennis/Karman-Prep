"use client";

// The free-trial offer (founder, 2026-12-21: "just have the pricing page pop up as a smaller
// version"; the first one was a column of words). It is the Pricing page's own cards, the same
// component (PlanCards), over a veil: from the bottom on a phone, in the middle on a wide screen.
// The cards are a deck (founder, 2026-12-22): Pro on top, the Cohort behind it on the left and
// Private on the right. Under a pointer the deck fans out a little; on a phone it is always a
// little fanned. A press on a card behind, a swipe, or the arrow keys brings that card to the top.
// The Private card has a pill that swaps Private 10 and Private 20.
// Pro's term switch picks 12 months, 3 months or monthly, its button goes straight to checkout,
// and under it one line says what is paid today (nothing) and what is charged on which day.
// "Not now" closes it. A locked thing opens it too, with the reason above the deck (`why`).
// Words and numbers: words.ts and pricing-data.ts, from offer.ts. Escape, Not now or a press
// outside closes it; focus stays inside while it is open and goes back where it was after.
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "@/components/site/deal/plan-cards.css";
import PlanCards from "@/components/site/deal/PlanCards";
import { pricingData } from "@/components/site/deal/pricing-data";
import { fraunces } from "@/components/site/display-font";
import { hanken } from "@/components/site/hanken-font";
import { youngSerif } from "@/components/site/home/fonts";
import { PRIVATE_PACKAGES, PRO_PLAN, PRO_TERMS } from "@/lib/marketing/offer";
import { useStill } from "@/lib/painting/useStill";
import styles from "./trial.module.css";
import { PRO_DEFAULT_TERM, TRIAL_WORDS as W, chargeLine, type ProTerm } from "./words";

const UP = { type: "spring", stiffness: 420, damping: 38, mass: 1 } as const;
const STILL = { duration: 0 } as const;

export default function TrialOffer({
  open,
  why,
  onClose,
}: {
  open: boolean;
  /** A locked thing opened it: its reason is the heading, with one line under it. */
  why?: { title: string; say: string } | null;
  onClose: () => void;
}) {
  const still = useStill();
  const [term, setTerm] = useState<ProTerm>(PRO_DEFAULT_TERM);
  const [phone, setPhone] = useState(false);
  const sheet = useRef<HTMLElement>(null);
  const deck = useRef<HTMLUListElement>(null);
  // which card is on top (its place in `slots`; null = Pro, to begin with), how tall it is (the
  // words under the deck sit right under it), and which Private package its card shows
  const [top, setTop] = useState<number | null>(null);
  const [tall, setTall] = useState(0);
  const [hours, setHours] = useState<string>(PRIVATE_PACKAGES[0].id);
  const touch = useRef<number | null>(null);
  const back = useRef<Element | null>(null);

  useEffect(() => {
    const m = matchMedia("(max-width: 640px)");
    const set = () => setPhone(m.matches);
    set();
    m.addEventListener("change", set);
    return () => m.removeEventListener("change", set);
  }, []);

  useEffect(() => {
    if (!open) return;
    back.current = document.activeElement;
    sheet.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (e.key !== "Tab" || !sheet.current) return;
      const all = [
        ...sheet.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input[type="radio"]:checked'
        ),
      ];
      if (all.length === 0) return;
      const [head, tail] = [all[0], all[all.length - 1]];
      if (e.shiftKey && document.activeElement === head) {
        e.preventDefault();
        tail.focus();
      } else if (!e.shiftKey && document.activeElement === tail) {
        e.preventDefault();
        head.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      (back.current as HTMLElement | null)?.focus?.({ preventScroll: true });
    };
  }, [open, onClose]);

  // the card and the day of the first payment are worked out when it opens, in the student's own
  // time zone; the card's button says what it starts
  const now = useMemo(() => new Date(), [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const cards = useMemo(() => {
    const { headline: _headline, ...all } = pricingData(now);
    return { ...all, self: all.self.map((p) => (p.id === PRO_PLAN.id ? { ...p, cta: W.go } : p)) };
  }, [now]);

  // the deck, left to right: the Cohort (while one is open), Pro, Private
  const slots = useMemo(() => {
    const priv = PRIVATE_PACKAGES.map((x) => x.id as string);
    const cohort = cards.tutor.find((x) => !priv.includes(x.id));
    return [
      ...(cohort ? [{ key: "cohort", id: cohort.id }] : []),
      { key: "pro", id: PRO_PLAN.id as string },
      { key: "private", id: hours },
    ];
  }, [cards, hours]);
  const pro = slots.findIndex((x) => x.key === "pro");
  const front = top ?? pro;
  const step = useCallback(
    (by: number) => setTop((now) => Math.max(0, Math.min(slots.length - 1, (now ?? pro) + by))),
    [slots.length, pro]
  );
  // the top card's height, kept as it grows and shrinks with its term and its SAT date
  const read = useCallback(() => {
    const card = deck.current?.children[front]?.firstElementChild as HTMLElement | null;
    setTall(card?.offsetHeight ?? 0);
  }, [front]);
  useEffect(() => {
    if (!open) {
      setTop(null);
      return setTall(0);
    }
    read();
    const el = deck.current;
    if (!el || !("ResizeObserver" in window)) return;
    const watch = new ResizeObserver(read);
    [...el.children].forEach((c) => c.firstElementChild && watch.observe(c.firstElementChild));
    return () => watch.disconnect();
  }, [open, read, hours]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, step]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={styles.veil}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={still ? STILL : { duration: 0.2 }}
          onClick={onClose}
        >
          <motion.section
            ref={sheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby="trial-title"
            tabIndex={-1}
            className={styles.sheet}
            initial={still ? false : phone ? { y: "100%" } : { y: 28, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={still ? undefined : phone ? { y: "100%" } : { y: 16, opacity: 0, scale: 0.98 }}
            transition={still ? STILL : UP}
            // the sheet is as wide as the screen, for the fanned deck: a press beside it closes it
            onClick={(e) => {
              if (e.target !== e.currentTarget) e.stopPropagation();
            }}
          >
            <h2 id="trial-title" className={why?.title ? styles.why : styles.sr}>
              {why?.title || W.title}
            </h2>
            {why?.say ? <p className={styles.say}>{why.say}</p> : null}
            <ul
              ref={deck}
              className={`kp-plans ${styles.deck} ${hanken.variable} ${youngSerif.variable} ${fraunces.variable}`}
              aria-label={W.plans}
              style={tall ? { height: tall } : undefined}
              onTouchStart={(e) => {
                touch.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                const moved = (e.changedTouches[0]?.clientX ?? 0) - (touch.current ?? 0);
                if (touch.current !== null && Math.abs(moved) > 44) step(moved < 0 ? 1 : -1);
                touch.current = null;
              }}
            >
              {slots.map((slot, i) => (
                <li
                  key={slot.key}
                  data-off={i - front}
                  onClick={i === front ? undefined : () => setTop(i)}
                >
                  {/* a card behind is a way to itself, not yet a set of buttons */}
                  <div inert={i !== front}>
                    <PlanCards
                      {...cards}
                      only={slot.id}
                      swap={
                        slot.key === "private"
                          ? {
                              label: W.hours,
                              plans: PRIVATE_PACKAGES.map((x) => x.id),
                              onSwap: setHours,
                            }
                          : undefined
                      }
                      start={{
                        side: "self",
                        plan: PRO_PLAN.id,
                        term: PRO_TERMS.findIndex((t) => t.term === term),
                      }}
                      onTerm={(_plan, k) => setTerm(PRO_TERMS[k]?.term ?? PRO_DEFAULT_TERM)}
                    />
                  </div>
                </li>
              ))}
            </ul>
            {/* Pro's own line; its room is kept under the other cards so Not now stays put */}
            <p className={styles.charge} aria-live="polite" data-off={front !== pro || undefined}>
              {chargeLine(term, now)}
            </p>
            <button type="button" className={styles.later} onClick={onClose}>
              {W.later}
            </button>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
