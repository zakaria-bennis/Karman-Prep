"use client";

// MOCKUP (founder, 2026-12-19): what a Free or Practice student sees under Settings, Guarantee.
// It copies the screen a student sees when they open their scores online (founder's own
// screenshot, 2026-12-19): the top bar with "Hi, name", the blue band "Your Latest Test" with the
// sitting and the test day, and the white card on it: TOTAL SCORE with the big number at the left,
// the two sections at the right, and under them "You've improved N points since your last SAT
// test!". The printed score is cut in two, falls away, and the guaranteed score takes its place.
// The pill menu on top picks Pro, Cohort or Private; the plan's card beside the screen is the
// website's card for that plan, in a color of its own, and holds the only button. It carries no
// College Board name or acorn and says it is an example. Design page only (?gstate=sell).
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useSearchParams } from "next/navigation";
import { fraunces } from "@/components/site/display-font";
import { everyPlanData } from "@/components/site/deal/pricing-data";
import { savedTestDate } from "@/lib/dates/test-day";
import { PRO_GUARANTEE as PG, guaranteeMax } from "@/lib/marketing/offer";
import { Seg } from "./settingsControls";
import { designSatDates, useSettings } from "./settingsStore";
import kit from "@/components/portal-kit/kit.module.css";
import styles from "./guaranteeAds.module.css";

type Key = "pro" | "cohort" | "private";

/** Each program: its card on the website, a color of its own, and the points it guarantees. */
const PROGRAMS: { key: Key; id: string; tab: string; go: string; tint: string; points: number }[] =
  [
    { key: "pro", id: "pro", tab: "Pro", go: "Go Pro", tint: "#2e5fe0", points: PG.bands[0].gain },
    {
      key: "cohort",
      id: "cohort",
      tab: "Cohort",
      go: "Go Cohort",
      tint: "#f07a2e",
      points: guaranteeMax("cohort"),
    },
    {
      key: "private",
      id: "private-20",
      tab: "Private",
      go: "Go One-on-One",
      tint: "#1c9aa6",
      points: guaranteeMax("private"),
    },
  ];
const TABS = PROGRAMS.map((p) => ({ value: p.key, label: p.tab }));

const SHORT = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const LONG =
  "January February March April May June July August September October November December".split(
    " "
  );
/** "2027-03-06" as the screen prints it: "Mar 6, 2027", and "SAT March 06, 2027 Administration". */
function printed(day: string) {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return {
    on: `${SHORT[m - 1]} ${d}, ${y}`,
    sitting: `SAT ${LONG[m - 1]} ${String(d).padStart(2, "0")}, ${y} Administration`,
  };
}

/** One score: the printed number is cut in two and falls away; the guaranteed one lands. */
function Swap({ was, now }: { was: number; now: number }) {
  return (
    <span className={styles.swap}>
      <span className={styles.old} aria-hidden="true">
        <b data-half="top">{was}</b>
        <b data-half="low">{was}</b>
        <i />
      </span>
      <b className={styles.new}>{now}</b>
    </span>
  );
}

/** The small card in the settings list, beside Guarantee: it rolls through the three programs. */
export function GoChip() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setN((x) => (x + 1) % PROGRAMS.length), 2600);
    return () => window.clearInterval(t);
  }, []);
  const p = PROGRAMS[n]!;
  // the design page shows it only beside the advertisement (?gstate=sell)
  if (useSearchParams()?.get("gstate") !== "sell") return null;
  return (
    <span className={styles.chip} style={{ "--tint": p.tint } as CSSProperties} aria-hidden="true">
      <span key={p.key}>{p.go}</span>
    </span>
  );
}

export function GuaranteeAd({ score }: { score: number }) {
  const s = useSettings();
  const [sel, setSel] = useState<Key>("pro");
  const program = PROGRAMS.find((p) => p.key === sel) ?? PROGRAMS[0]!;
  const plan = useMemo(() => {
    const all = everyPlanData(new Date());
    return [...all.self, ...all.tutor].find((p) => p.id === program.id);
  }, [program.id]);
  const day = savedTestDate(s.testDate) ?? designSatDates()[0] ?? null;
  const test = day ? printed(day) : null;
  const half = Math.round(score / 20) * 10;
  const add = Math.round(program.points / 20) * 10;
  const total = Math.min(1600, score + program.points);
  const first = (s.name || "there").split(" ")[0];
  const term = plan?.terms?.[0];

  return (
    // data-wide: the settings page gives this pane the rest of the screen's width
    <section
      className={`${styles.ad} ${fraunces.variable}`}
      data-wide=""
      style={{ "--tint": program.tint } as CSSProperties}
    >
      <Seg value={sel} options={TABS} onChange={setSel} label="Program" />

      <div className={styles.report}>
        <p className={styles.bar}>
          <b>SAT Scores</b>
          <span>
            Hi, <b>{first}</b>
          </span>
        </p>
        <p className={styles.crumb}>Your Score Reports</p>
        <div className={styles.band}>
          <h3>Your Latest Test</h3>
          {test && (
            <p>
              {test.sitting}
              <br />
              Tested on: {test.on}
            </p>
          )}
        </div>
        <div className={styles.card} key={program.key}>
          <div className={styles.scores}>
            <p className={styles.total}>
              <small>Total score</small>
              <Swap was={score} now={total} />
              <em>400 - 1600</em>
            </p>
            <div>
              <p>
                <small>Reading and Writing</small>
                <Swap was={half} now={half + add} />
                <em>200 - 800</em>
              </p>
              <p>
                <small>Math</small>
                <Swap was={score - half} now={total - half - add} />
                <em>200 - 800</em>
              </p>
            </div>
          </div>
          <p className={styles.improved}>
            You&rsquo;ve improved <b>{total - score} points</b> since your last SAT test!*
          </p>
          <p className={styles.fine}>
            *{program.key === "pro" ? "The" : "Up to the"} points {plan?.name ?? program.tab}{" "}
            guarantees, or your money back. Example. Not a College Board score report.
          </p>
        </div>
      </div>

      {plan && (
        <aside className={styles.plan} key={plan.id}>
          {plan.promise && (
            <p className={styles.promise}>
              <svg viewBox="0 0 20 22" aria-hidden="true">
                <path d="M10 1l8 3v6c0 5.200-3.400 9-8 11-4.600-2-8-5.800-8-11V4z" />
                <path d="M6.200 10.800l2.700 2.700 5-5.300" data-tick />
              </svg>
              {plan.promise}
            </p>
          )}
          <h3>{plan.name}</h3>
          <p className={styles.price}>
            <b>{term?.price ?? plan.price}</b>
            <span>{term?.unit ?? plan.unit}</span>
          </p>
          <ul>
            {plan.bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
          <a className={kit.go} href={term?.href ?? plan.href}>
            {program.go}
          </a>
        </aside>
      )}
    </section>
  );
}
