"use client";

// The free-trial offer (founder, 2026-12-20: the trial "pops up, just kind of like how Acely does it").
// One piece of glass over the portal: from the bottom on a phone, in the middle on a wide screen. It
// says what three days of Pro open, lets the student pick 12 months, 3 months (picked to begin with) or
// monthly, states what is paid today (nothing) and what is charged on which day, and its one button goes
// straight to checkout. A locked thing opens it too, with the reason as its heading (`why`).
// Words and numbers: words.ts, from offer.ts. Escape, the close button or a press outside closes it;
// focus stays inside while it is open and goes back where it was after.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Orb } from "@/components/shared/Orb";
import { useStill } from "@/lib/painting/useStill";
import styles from "./trial.module.css";
import { PRO_DEFAULT_TERM, TRIAL_WORDS as W, chargeLine, termRows, type ProTerm } from "./words";

const UP = { type: "spring", stiffness: 420, damping: 38, mass: 1 } as const;
const STILL = { duration: 0 } as const;

function Check() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
      <path d="M4.5 10.5l3.5 3.5 7.5-8" />
    </svg>
  );
}

function Shield() {
  return (
    <svg viewBox="0 0 20 22" width="18" height="20" aria-hidden="true">
      <path d="M10 1.5l7.5 2.8v6c0 4.700-3.200 8.200-7.500 9.900-4.300-1.700-7.500-5.200-7.500-9.900v-6z" />
    </svg>
  );
}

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
  const [going, setGoing] = useState(false);
  const [phone, setPhone] = useState(false);
  const sheet = useRef<HTMLElement>(null);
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
    sheet.current?.querySelector<HTMLElement>("[data-first]")?.focus({ preventScroll: true });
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

  // the day of the first payment is read when the sheet opens, in the student's own time zone
  const now = new Date();
  const rows = termRows(now);
  const picked = rows.find((r) => r.term === term) ?? rows[0];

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
            className={styles.sheet}
            initial={still ? false : phone ? { y: "100%" } : { y: 28, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={still ? undefined : phone ? { y: "100%" } : { y: 16, opacity: 0, scale: 0.98 }}
            transition={still ? STILL : UP}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className={styles.close}
              aria-label={W.close}
              data-first
              onClick={onClose}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
              </svg>
            </button>
            <h2 id="trial-title">{why?.title || W.title}</h2>
            {why?.say ? <p className={styles.say}>{why.say}</p> : null}
            {why?.title ? <p className={styles.say}>{W.title}.</p> : null}

            <ul className={styles.gets}>
              {W.gets.map((line) => (
                <li key={line}>
                  <Check />
                  {line}
                </li>
              ))}
            </ul>

            <fieldset className={styles.terms}>
              <legend>{W.pick}</legend>
              {rows.map((r) => (
                <label key={r.term} className={styles.row} data-on={r.term === term || undefined}>
                  <input
                    type="radio"
                    name="trial-term"
                    value={r.term}
                    checked={r.term === term}
                    onChange={() => setTerm(r.term)}
                  />
                  <span className={styles.dot} aria-hidden="true" />
                  <span className={styles.name}>
                    <b>{r.label}</b>
                    {r.tag ? <em>{r.tag}</em> : null}
                    <small>
                      {r.was ? (
                        <>
                          <span className={styles.sr}>{W.was} </span>
                          <s>{r.was}</s>{" "}
                        </>
                      ) : null}
                      {r.billed}
                    </small>
                  </span>
                  <span className={styles.per}>
                    <b>{r.perMonth}</b>
                    <small>{W.month}</small>
                  </span>
                </label>
              ))}
            </fieldset>

            <p className={styles.charge} aria-live="polite">
              {chargeLine(term, now)}
            </p>
            <a
              className={styles.go}
              href={picked.href}
              aria-busy={going || undefined}
              onClick={() => setGoing(true)}
            >
              {going ? <Orb label={W.going} /> : W.go}
            </a>
            <p className={styles.promise}>
              <Shield />
              {W.guarantee}
            </p>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
