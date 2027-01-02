"use client";

// What a student on Free sees under Settings, Guarantee (founder, 2026-12-19): not one in a school's class, nor one
// whose Pro comes from an outside tutor.
// It copies the screen a student sees when they open their scores online (founder's own
// screenshot, 2026-12-19): the top bar with "Hi, name", the blue band "Your Latest Test" with the
// sitting and the test day, and the white card on it: TOTAL SCORE with the big number at the left,
// the two sections at the right, and under them "You've improved N points since your last SAT
// test!". Opening the folder, the screen slides down into place and the plan's card slides out
// from behind it; a second later the three scores tick upward to the guaranteed score. The two
// sections never gain the same amount (sectionGains).
// The pill menu on top picks Pro, Cohort or Private; the plan's card beside the screen is the
// website's card for that plan, in a color of its own, and holds the only button. It carries no
// College Board name or acorn. The numbers are in guaranteeAdScore.ts. On the design page:
// ?gstate=sell.
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useSearchParams } from "next/navigation";
import { fraunces } from "@/components/plans/plan-fonts";
import { everyPlanData } from "@/components/site/deal/pricing-data";
import { toStudent } from "@/components/site/deal/to-student";
import { seatWaitsLine } from "@/lib/plans/opening-words";
import { savedTestDate } from "@/lib/dates/test-day";
import {
  programGain,
  programMax,
  sectionGains,
  type Program,
  type Start,
} from "./guaranteeAdScore";
import { usePortalData } from "./portalData";
import { Seg } from "./settingsControls";
import { sellsGuarantee } from "./settingsFolders";
import { useSettings } from "./settingsStore";
import "@/components/site/deal/plan-colors.css";
import kit from "@/components/portal-kit/kit.module.css";
import styles from "./guaranteeAds.module.css";
import { onStill, prefersStill } from "@/lib/painting/motion";

type Key = Program;

/** Each program: its card on the website and its color there (plan-colors.css). */
const PROGRAMS: { key: Key; id: string; tab: string; go: string; tint: string }[] = [
  { key: "pro", id: "pro", tab: "Pro", go: "Go Pro", tint: "var(--plan-pro)" },
  { key: "cohort", id: "cohort", tab: "Cohort", go: "Go Cohort", tint: "var(--plan-cohort)" },
  {
    key: "private",
    id: "private-20",
    tab: "Private",
    go: "Go Private",
    tint: "var(--plan-private)",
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

/** The gains shown right now: nothing at first, then counted up point by point to the guaranteed gain,
 *  `wait` ms after `key` changes. With reduced motion they are simply there. */
function useTicking(key: string, points: number, start: Start, wait: number) {
  const [gain, setGain] = useState({ rw: 0, math: 0 });
  useEffect(() => {
    const goal = sectionGains(points, start);
    if (prefersStill()) {
      setGain(goal);
      return;
    }
    setGain({ rw: 0, math: 0 });
    let frame = 0;
    const timer = window.setTimeout(() => {
      const from = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - from) / 1800);
        // point by point, so the count is smooth; slower at the end, landing on the exact gain
        const eased = 1 - (1 - t) ** 3;
        setGain({ rw: Math.round(goal.rw * eased), math: Math.round(goal.math * eased) });
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, wait);
    const off = onStill(() => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      setGain(goal);
    });
    return () => {
      off();
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [key, points, start, wait]);
  return gain;
}

/** The small glass badge in the settings list, beside Guarantee: the three programs, one over the
 *  other, each fading up into the last one's place in a tint of its own. */
export function GoChip() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const t = window.setInterval(
      () => prefersStill() || setN((x) => (x + 1) % PROGRAMS.length),
      3000
    );
    return () => window.clearInterval(t);
  }, []);
  // a student who is sold the guarantee; the design page shows it beside the advertisement (?gstate=sell)
  const real = usePortalData();
  const asked = useSearchParams()?.get("gstate") === "sell";
  // nor to one who holds a Cohort seat already: it would offer them the Cohort
  if (real ? !sellsGuarantee(real) || real.cohortOpens : !asked) return null;
  return (
    <span
      className={styles.chip}
      style={{ "--tint": PROGRAMS[n]!.tint } as CSSProperties}
      aria-hidden="true"
    >
      {PROGRAMS.map((p, k) => (
        <span key={p.key} data-on={k === n || undefined} data-gone={k === (n + 2) % 3 || undefined}>
          {p.go}
        </span>
      ))}
    </span>
  );
}

export function GuaranteeAd({ start, satDates }: { start: Start; satDates: readonly string[] }) {
  const s = useSettings();
  const seat = usePortalData()?.cohortOpens;
  const [sel, setSel] = useState<Key>("pro");
  const program = PROGRAMS.find((p) => p.key === sel) ?? PROGRAMS[0]!;
  const plan = useMemo(() => {
    const all = toStudent(everyPlanData(new Date()));
    return [...all.self, ...all.tutor].find((p) => p.id === program.id);
  }, [program.id]);
  const day = savedTestDate(s.testDate) ?? satDates[0] ?? null;
  const test = day ? printed(day) : null;
  const score = start.total;
  const half = start.rw;
  // the same start as long as its numbers are the same, so the count never restarts on its own
  const from = useMemo(
    () => ({ total: start.total, rw: start.rw, math: start.math }),
    [start.total, start.rw, start.math]
  );
  // the first time, the scores wait for the screen to slide in and settle; once another program
  // has been picked, a beat
  const [swapped, setSwapped] = useState(false);
  const points = programGain(program.key, score) ?? programMax(program.key);
  const gain = useTicking(program.key, Math.min(points, 1600 - score), from, swapped ? 350 : 2700);
  const gained = gain.rw + gain.math;
  const first = (s.name || "there").split(" ")[0];
  const term = plan?.terms?.[0];

  return (
    // data-wide: the settings page gives this pane the rest of the screen's width
    <section
      className={`${styles.ad} ${fraunces.variable}`}
      data-wide=""
      style={{ "--tint": program.tint } as CSSProperties}
    >
      <Seg
        value={sel}
        options={TABS}
        onChange={(key) => {
          setSel(key);
          setSwapped(true);
        }}
        label="Program"
      />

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
        <div className={styles.card}>
          <div className={styles.scores}>
            <p className={styles.total}>
              <small>Total score</small>
              <b>{score + gained}</b>
              <em>400 - 1600</em>
            </p>
            <div>
              <p>
                <small>Reading and Writing</small>
                <b>{half + gain.rw}</b>
                <em>200 - 800</em>
              </p>
              <p>
                <small>Math</small>
                <b>{score - half + gain.math}</b>
                <em>200 - 800</em>
              </p>
            </div>
          </div>
          <p className={styles.improved} data-on={gained > 0 || undefined}>
            You&rsquo;ve improved <b>{gained} points</b> since your last SAT test!
          </p>
        </div>
      </div>

      {plan && (
        <aside className={styles.plan} key={plan.id} data-swap={swapped || undefined}>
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
          {seat && program.key === "cohort" ? (
            <p>{seatWaitsLine(seat)}</p>
          ) : (
            <a className={kit.go} href={term?.href ?? plan.href}>
              {program.go}
            </a>
          )}
        </aside>
      )}
    </section>
  );
}
