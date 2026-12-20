"use client";

// MOCKUPS (founder, 2026-12-19): what a Free or Practice student sees under Settings, Guarantee.
// An illustrated advertisement for the three guarantees, drawn in code: Pro's first, then the
// Cohort's and Private's, each with what comes with it. Three looks on the design page
// (?gstate=sell&g=a|b|c); the one he picks stays and the others go. The brand color is kept for the
// button and the chosen bar. Every number is from offer.ts.
import { useState, type CSSProperties } from "react";
import {
  MARCH_PROGRAM as MP,
  PRIVATE_PACKAGES,
  PRO_GUARANTEE as PG,
  PRO_PLAN,
  QUESTION_BANK as QB,
  formatPrice,
  guaranteeMax,
} from "@/lib/marketing/offer";
import { Fox } from "@/components/portal/Fox";
import kit from "@/components/portal-kit/kit.module.css";
import styles from "./guaranteeAds.module.css";

export type AdLook = "a" | "b" | "c";
type Key = "pro" | "cohort" | "private";

interface Offer {
  key: Key;
  name: string;
  points: number;
  upTo: boolean;
  price: string;
  lines: string[];
  go: string;
}

const OFFERS: Offer[] = [
  {
    key: "pro",
    name: PRO_PLAN.name,
    points: PG.bands[0].gain,
    upTo: false,
    price: `${formatPrice(PRO_PLAN.monthly)} a month`,
    lines: [
      `${QB.verifiedCount} questions, the hardest included`,
      `${QB.proTests} full-length exams`,
      "Video explanations",
    ],
    go: "Get Pro",
  },
  {
    key: "cohort",
    name: "Cohort",
    points: guaranteeMax("cohort"),
    upTo: true,
    price: `${formatPrice(MP.price)} for ${MP.weeks} weeks`,
    lines: [
      `${MP.classesPerWeek} live classes a week`,
      `${MP.fullLengthTests} full-length tests`,
      "Everything in Pro",
    ],
    go: "See the Cohort",
  },
  {
    key: "private",
    name: "Private",
    points: guaranteeMax("private"),
    upTo: true,
    price: `From ${formatPrice(PRIVATE_PACKAGES[0].price)}`,
    lines: ["Your own tutor, one on one", "Sessions around your week", "Everything in Pro"],
    go: "See Private",
  },
];
const TOP = Math.max(...OFFERS.map((o) => o.points));
const gain = (o: Offer) => `${o.upTo ? "up to " : ""}+${o.points}`;

/** What the chosen program promises and brings, with the one gold button. */
function Detail({ o }: { o: Offer }) {
  return (
    <div className={styles.detail} key={o.key}>
      <p className={styles.promise}>
        {o.name}: {gain(o)} points, or your money back.
      </p>
      <ul className={styles.lines}>
        {o.lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      <div className={styles.go}>
        <button type="button" className={kit.go}>
          {o.go}
        </button>
        <small>{o.price}</small>
      </div>
    </div>
  );
}

/** A wax seal pressed with the fox. */
function Seal() {
  return (
    <span className={styles.seal} aria-hidden="true">
      <svg viewBox="-34 -34 68 68">
        <circle r="29" data-beads />
        <circle r="26" data-wax />
        <circle r="20" data-ring />
      </svg>
      <Fox size={30} />
    </span>
  );
}

/* A: three signed promises on paper. The chosen one comes to the front. */
function Papers({ sel, pick }: { sel: Key; pick: (k: Key) => void }) {
  const rest = OFFERS.filter((o) => o.key !== sel);
  const slot = (o: Offer) => (o.key === sel ? "front" : o === rest[0] ? "left" : "right");
  return (
    <div className={styles.desk}>
      {OFFERS.map((o) => (
        <button
          key={o.key}
          type="button"
          className={styles.paper}
          data-slot={slot(o)}
          aria-pressed={o.key === sel}
          onClick={() => pick(o.key)}
        >
          <small>Karman guarantee</small>
          <b>{o.name}</b>
          {o.upTo && <i>up to</i>}
          <strong>+{o.points}</strong>
          <span>points, or your money back</span>
          <em>Karman</em>
          <Seal />
        </button>
      ))}
    </div>
  );
}

/** One paper lantern. */
function Lantern() {
  return (
    <svg viewBox="0 0 80 112" aria-hidden="true">
      <path d="M40 0V8" data-cord />
      <rect x="27" y="8" width="26" height="7" rx="2.5" data-cap />
      <path d="M24 15H56C70 32 71 74 59 96H21C9 74 10 32 24 15Z" data-body />
      <path d="M40 15V96M30 15C22 40 22 72 29 96M50 15C58 40 58 72 51 96" data-rib />
      <ellipse cx="40" cy="62" rx="15" ry="24" data-light />
      <rect x="25" y="96" width="30" height="6" rx="2.5" data-cap />
      <path d="M40 102V112" data-cord />
    </svg>
  );
}

const STARS: [number, number][] = [
  [6, 14],
  [14, 40],
  [22, 8],
  [31, 26],
  [38, 12],
  [47, 34],
  [55, 6],
  [63, 22],
  [71, 44],
  [79, 10],
  [88, 30],
  [94, 16],
  [10, 62],
  [44, 56],
  [84, 58],
];

/* B: three lanterns over the hills, the fox watching them. Each rises as high as its promise. */
function Lanterns({ sel, pick }: { sel: Key; pick: (k: Key) => void }) {
  return (
    <div className={styles.night}>
      {STARS.map(([x, y]) => (
        <i key={`${x}-${y}`} className={styles.star} style={{ left: `${x}%`, top: `${y}%` }} />
      ))}
      <svg
        className={styles.hills}
        viewBox="0 0 600 120"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0 120V78C70 40 150 46 220 74C300 104 380 60 470 52C530 47 570 60 600 72V120Z" />
        <path d="M0 120V96C90 70 170 92 260 100C360 108 460 84 600 96V120Z" data-near />
      </svg>
      <span className={styles.watcher} aria-hidden="true">
        <Fox size={64} />
      </span>
      {OFFERS.map((o, i) => (
        <button
          key={o.key}
          type="button"
          className={styles.lantern}
          aria-pressed={o.key === sel}
          onClick={() => pick(o.key)}
          style={
            {
              left: `${38 + i * 23}%`,
              bottom: `${(o.points / TOP) * 34 - 4}%`,
              "--wait": `${i * -1.3}s`,
            } as CSSProperties
          }
        >
          <Lantern />
          <b>
            {o.upTo && <i>up to</i>}+{o.points}
          </b>
          <small>{o.name}</small>
        </button>
      ))}
    </div>
  );
}

/* C: the score ruler. The fox sits at today's score; each bar reaches as far as its promise. */
function Ruler({ sel, pick }: { sel: Key; pick: (k: Key) => void }) {
  return (
    <div className={styles.ruler}>
      <span className={styles.today} aria-hidden="true">
        <Fox size={54} />
        <small>Today</small>
      </span>
      <div className={styles.bars}>
        {OFFERS.map((o, i) => (
          <button
            key={o.key}
            type="button"
            className={styles.bar}
            aria-pressed={o.key === sel}
            onClick={() => pick(o.key)}
            style={{ "--reach": `${(o.points / TOP) * 100}%`, "--n": i } as CSSProperties}
          >
            <i>
              <small>{o.name}</small>
              <b>{gain(o)}</b>
            </i>
          </button>
        ))}
        <div className={styles.ticks} aria-hidden="true">
          {[0, 50, 100, 150, 200].map((t) => (
            <span key={t} style={{ left: `${(t / TOP) * 100}%` }}>
              {t === 0 ? "0" : `+${t}`}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

const HEAD: Record<AdLook, string> = {
  a: "A promise, in writing.",
  b: "Watch your score rise.",
  c: "How far we promise.",
};

export function GuaranteeAd({ look }: { look: AdLook }) {
  const [sel, setSel] = useState<Key>("pro");
  const o = OFFERS.find((x) => x.key === sel) ?? OFFERS[0]!;
  const Scene = look === "a" ? Papers : look === "b" ? Lanterns : Ruler;
  return (
    <section className={styles.ad} data-look={look}>
      <p className={styles.kicker}>Guaranteed</p>
      <h2>{HEAD[look]}</h2>
      <Scene sel={sel} pick={setSel} />
      <Detail o={o} />
    </section>
  );
}
