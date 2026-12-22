"use client";

// The free-trial offer (founder, 2026-12-21: "just have the pricing page pop up as a smaller
// version"). It is the Pricing page's own card (PlanCards), over a veil: from the bottom on a
// phone, in the middle on a wide screen.
// TWO LOOKS ARE HERE FOR THE FOUNDER TO PICK FROM (2026-12-22; the deck of cards was dropped):
//   rows  three plans in a column, Pro, the Cohort and Private. Each shows its name, one line and
//         its price; one is open as its full card (Pro to begin with), a press opens another.
//   line  Pro's card alone, and under it one link to the Pricing page for the tutor plans.
// /dev/level-check?look=line shows the second. Delete the one he does not pick, and `look`.
// Pro's term switch picks 12 months, 3 months or monthly, its button goes straight to checkout,
// and under it one line says what is paid today (nothing) and what is charged on which day.
// "Not now" closes it. A locked thing opens it too, with the reason above the plans (`why`).
// Words and numbers: words.ts and pricing-data.ts, from offer.ts. Escape, Not now or a press
// outside closes it; focus stays inside while it is open and goes back where it was after.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import "@/components/site/deal/plan-cards.css";
import PlanCards from "@/components/site/deal/PlanCards";
import { pricingData } from "@/components/site/deal/pricing-data";
import { fraunces } from "@/components/site/display-font";
import { hanken } from "@/components/site/hanken-font";
import { youngSerif } from "@/components/site/home/fonts";
import { ROUTES } from "@/components/site/routes";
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
  // which plan is open as its full card, and which Private package that card shows
  const [at, setAt] = useState<"pro" | "cohort" | "private">("pro");
  const [hours, setHours] = useState<string>(PRIVATE_PACKAGES[0].id);
  const [look, setLook] = useState<"rows" | "line">("rows");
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

  // the three plans, Pro first: what a closed row says, and the card it opens
  const rows = useMemo(() => {
    const priv = PRIVATE_PACKAGES.map((x) => x.id as string);
    const pro = cards.self.find((x) => x.id === PRO_PLAN.id);
    const cohort = cards.tutor.find((x) => !priv.includes(x.id));
    const first = cards.tutor.find((x) => x.id === priv[0]);
    const t = pro?.terms?.[PRO_TERMS.findIndex((x) => x.term === term)];
    return [
      {
        key: "pro" as const,
        id: PRO_PLAN.id as string,
        name: PRO_PLAN.name,
        price: t?.price,
        unit: t?.unit,
      },
      ...(cohort
        ? [
            {
              key: "cohort" as const,
              id: cohort.id,
              name: cohort.name,
              price: cohort.price,
              unit: cohort.unit,
            },
          ]
        : []),
      { key: "private" as const, id: hours, name: W.private, price: first?.price, unit: W.from },
    ];
  }, [cards, hours, term]);
  useEffect(() => {
    if (!open) return setAt("pro");
    setLook(new URLSearchParams(location.search).get("look") === "line" ? "line" : "rows");
  }, [open]);

  const card = (row: (typeof rows)[number]) => (
    <PlanCards
      {...cards}
      only={row.id}
      swap={
        row.key === "private"
          ? { label: W.hours, plans: PRIVATE_PACKAGES.map((x) => x.id), onSwap: setHours }
          : undefined
      }
      start={{
        side: "self",
        plan: PRO_PLAN.id,
        term: PRO_TERMS.findIndex((t) => t.term === term),
      }}
      onTerm={(_plan, k) => setTerm(PRO_TERMS[k]?.term ?? PRO_DEFAULT_TERM)}
    />
  );
  const fonts = `${hanken.variable} ${youngSerif.variable} ${fraunces.variable}`;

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
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="trial-title" className={why?.title ? styles.why : styles.sr}>
              {why?.title || W.title}
            </h2>
            {why?.say ? <p className={styles.say}>{why.say}</p> : null}
            {look === "line" ? (
              <div className={`kp-plans ${styles.one} ${fonts}`}>{card(rows[0])}</div>
            ) : (
              <ul className={`kp-plans ${styles.rows} ${fonts}`} aria-label={W.plans}>
                {rows.map((row) => (
                  <li key={row.key} data-plan={row.key}>
                    {row.key === at ? (
                      <>
                        {card(row)}
                        {row.key === "pro" ? (
                          <p className={styles.charge} aria-live="polite">
                            {chargeLine(term, now)}
                          </p>
                        ) : null}
                      </>
                    ) : (
                      <button type="button" className={styles.row} onClick={() => setAt(row.key)}>
                        <span className={styles.name}>{row.name}</span>
                        <span className={styles.what}>{W.rows[row.key]}</span>
                        <span className={styles.cost}>
                          {row.key === "private" ? <small>{row.unit} </small> : null}
                          <b>{row.price}</b>
                          {row.key === "pro" ? <small> {row.unit}</small> : null}
                        </span>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {look === "line" ? (
              <p className={styles.charge} aria-live="polite">
                {chargeLine(term, now)}
              </p>
            ) : null}
            {look === "line" ? (
              <a className={styles.more} href={ROUTES.pricing}>
                {W.more}
              </a>
            ) : null}
            <button type="button" className={styles.later} onClick={onClose}>
              {W.later}
            </button>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
