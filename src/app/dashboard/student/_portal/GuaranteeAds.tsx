"use client";

// MOCKUP (founder, 2026-12-19): what a Free or Practice student sees under Settings, Guarantee.
// A score report laid out like the real one, with the student's name, and the guaranteed score
// penciled in beside theirs. The pill menu on top picks Pro, Cohort or Private, and the pencil
// writes that program's number. Drawn in code; it carries no College Board name or mark and says
// it is an illustration. Design page only (?gstate=sell). Every number is from offer.ts.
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
import { Seg } from "./settingsControls";
import kit from "@/components/portal-kit/kit.module.css";
import styles from "./guaranteeAds.module.css";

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
const TABS = OFFERS.map((o) => ({ value: o.key, label: o.name }));

/** The SAT's scale. */
const LOW = 400;
const HIGH = 1600;
const at = (score: number) => `${((score - LOW) / (HIGH - LOW)) * 100}%`;

/** One section's score and its bar, as the report prints them. */
function Section({ name, score }: { name: string; score: number }) {
  return (
    <div className={styles.section}>
      <small>{name}</small>
      <b>{score}</b>
      <span>200 to 800</span>
      <i style={{ "--at": `${((score - 200) / 600) * 100}%` } as CSSProperties} />
    </div>
  );
}

export function GuaranteeAd({ name, score }: { name: string; score: number }) {
  const [sel, setSel] = useState<Key>("pro");
  const o = OFFERS.find((x) => x.key === sel) ?? OFFERS[0]!;
  const target = Math.min(HIGH, score + o.points);
  const half = Math.round(score / 20) * 10;
  return (
    <section className={styles.ad}>
      <Seg value={sel} options={TABS} onChange={setSel} label="Program" />

      <div className={styles.report}>
        <header>
          <b>SAT Score Report</b>
          <span>Illustration</span>
        </header>
        <dl className={styles.who}>
          <div>
            <dt>Name</dt>
            <dd>{name}</dd>
          </div>
          <div>
            <dt>Test</dt>
            <dd>Your next SAT</dd>
          </div>
        </dl>

        <div className={styles.total}>
          <div className={styles.was}>
            <small>Your total score</small>
            <b>{score}</b>
            <span>400 to 1600</span>
          </div>
          {/* the pencil: redrawn each time a program is picked */}
          <div className={styles.pencil} key={o.key}>
            <svg className={styles.arrow} viewBox="0 0 90 44" aria-hidden="true">
              <path pathLength={1} d="M4 30C26 8 54 6 80 22" />
              <path pathLength={1} d="M68 12L82 23L66 29" data-head />
            </svg>
            <p className={styles.now}>
              {o.upTo && <i>up to</i>}
              <b>{target}</b>
              <svg viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true">
                <path
                  pathLength={1}
                  d="M104 7C36 3 7 28 10 54C14 86 70 96 122 92C176 88 196 62 190 40C184 14 132 3 82 9"
                />
              </svg>
            </p>
          </div>
        </div>

        <div
          className={styles.scale}
          style={{ "--from": at(score), "--to": at(target) } as CSSProperties}
          aria-hidden="true"
        >
          <i />
          <b />
          <span>400</span>
          <span>1600</span>
        </div>

        <div className={styles.sections}>
          <Section name="Reading and Writing" score={half} />
          <Section name="Math" score={score - half} />
        </div>

        <p className={styles.note} key={`note ${o.key}`}>
          {o.upTo ? "Up to +" : "+"}
          {o.points} points, or your money back.
          <em>Karman</em>
        </p>
      </div>

      <div className={styles.detail} key={`detail ${o.key}`}>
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
    </section>
  );
}
