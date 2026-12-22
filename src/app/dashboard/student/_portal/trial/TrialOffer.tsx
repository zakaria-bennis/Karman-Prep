"use client";

// The free-trial offer (founder, 2026-12-21: "just have the pricing page pop up as a smaller
// version"; the first one was a column of words). It is the Pricing page's own cards, the same
// component (PlanCards), over a veil: from the bottom on a phone, in the middle on a wide screen.
// Pro's card is in front. Cohort, Private 10 and Private 20 stand beside it, poking out from the
// edge (founder, 2026-12-22): a swipe or a tap on one brings it to the middle. Pro's term switch
// picks 12 months, 3 months or monthly, its button goes straight to checkout, and under it one line
// says what is paid today (nothing) and what is charged on which day. "Not now" closes it.
// A locked thing opens it too, with the reason above the cards (`why`).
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
import { PRO_PLAN, PRO_TERMS } from "@/lib/marketing/offer";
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
  const rail = useRef<HTMLUListElement>(null);
  // the card in the middle, and how tall it is: the words under the row sit right under that card
  const [front, setFront] = useState({ at: 0, tall: 0 });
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

  const plans = useMemo(() => [...cards.self, ...cards.tutor].map((p) => p.id), [cards]);
  const read = useCallback(() => {
    const el = rail.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const mid = box.left + box.width / 2;
    let at = 0;
    let near = Infinity;
    [...el.children].forEach((c, i) => {
      const li = c.getBoundingClientRect();
      const off = Math.abs(li.left + li.width / 2 - mid);
      if (off < near) [near, at] = [off, i];
    });
    const tall = (el.children[at]?.firstElementChild as HTMLElement | null)?.offsetHeight ?? 0;
    setFront((was) => (was.at === at && was.tall === tall ? was : { at, tall }));
  }, []);
  useEffect(() => {
    if (!open) return setFront({ at: 0, tall: 0 });
    read();
    // a card grows and shrinks with its term and its SAT date
    const el = rail.current;
    if (!el || !("ResizeObserver" in window)) return;
    const watch = new ResizeObserver(read);
    [...el.children].forEach((c) => c.firstElementChild && watch.observe(c.firstElementChild));
    return () => watch.disconnect();
  }, [open, read]);
  // the row alone moves (scrollIntoView would slide the page under it too)
  function bring(i: number) {
    const el = rail.current;
    const li = el?.children[i]?.getBoundingClientRect();
    if (!el || !li) return;
    const box = el.getBoundingClientRect();
    el.scrollBy({
      left: li.left + li.width / 2 - (box.left + box.width / 2),
      behavior: still ? "auto" : "smooth",
    });
  }
  const onPro = plans[front.at] === PRO_PLAN.id;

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
            // the sheet is as wide as the screen, for the row of cards: a press beside them closes it
            onClick={(e) => {
              const on = e.target as HTMLElement;
              if (on !== e.currentTarget && on !== rail.current) e.stopPropagation();
            }}
          >
            <h2 id="trial-title" className={why?.title ? styles.why : styles.sr}>
              {why?.title || W.title}
            </h2>
            {why?.say ? <p className={styles.say}>{why.say}</p> : null}
            <ul
              ref={rail}
              className={`kp-plans ${styles.rail} ${hanken.variable} ${youngSerif.variable} ${fraunces.variable}`}
              aria-label={W.plans}
              onScroll={read}
              style={front.tall ? { height: front.tall } : undefined}
            >
              {plans.map((id, i) => (
                <li
                  key={id}
                  data-front={i === front.at || undefined}
                  onClick={i === front.at ? undefined : () => bring(i)}
                >
                  {/* a card at the edge is a way to itself, not yet a set of buttons */}
                  <div inert={i !== front.at}>
                    <PlanCards
                      {...cards}
                      only={id}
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
            <p className={styles.charge} aria-live="polite" data-off={!onPro || undefined}>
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
