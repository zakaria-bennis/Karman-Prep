"use client";

// MOCKUP (founder, 2026-12-19): what a Free or Practice student sees under Settings, Guarantee.
// A score report laid out like College Board's printed one (black on white, "Your Score Report",
// the "SAT Scores" card, seven-step Knowledge and Skills bars), with the student's name and their
// SAT date. The printed score is cut in two, falls away, and the guaranteed score takes its place.
// The pill menu on top picks Pro, Cohort or Private; the plan's card beside the report is the
// website's card for that plan, in that plan's color, and holds the only button. It carries no
// College Board name or mark and says it is an example. Design page only (?gstate=sell).
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useSearchParams } from "next/navigation";
import { everyPlanData } from "@/components/site/deal/pricing-data";
import { savedTestDate } from "@/lib/dates/test-day";
import { PRO_GUARANTEE as PG, guaranteeMax } from "@/lib/marketing/offer";
import { Seg } from "./settingsControls";
import { designSatDates, useSettings } from "./settingsStore";
import kit from "@/components/portal-kit/kit.module.css";
import styles from "./guaranteeAds.module.css";

type Key = "pro" | "cohort" | "private";

/** Each program: its card on the website, its color there, and the points it guarantees. */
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

const HIGH = 1600;
const MONTHS = ["Jan.", "Feb.", "Mar.", "Apr.", "May", "June", "July", "Aug.", "Sept.", "Oct."];
const LONG = ["January", "February", "March", "April", "May", "June", "July", "August"];
/** "2027-03-13" as the report prints it: "Mar. 13, 2027", and its sitting, "SAT March 2027". */
function printed(day: string) {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  const short = [...MONTHS, "Nov.", "Dec."][m - 1];
  const long = [...LONG, "September", "October", "November", "December"][m - 1];
  return { on: `${short} ${d}, ${y}`, sitting: `SAT ${long} ${y}` };
}

/** The eight content areas, as the report names them, with stand-in levels out of seven. */
const AREAS: { section: string; rows: [string, string, number][] }[] = [
  {
    section: "Reading and Writing",
    rows: [
      ["Information and Ideas", "26% of test section, 12-14 questions", 5],
      ["Craft and Structure", "28% of test section, 13-15 questions", 4],
      ["Expression of Ideas", "20% of test section, 8-12 questions", 5],
      ["Standard English Conventions", "26% of test section, 11-15 questions", 4],
    ],
  },
  {
    section: "Math",
    rows: [
      ["Algebra", "35% of test section, 13-15 questions", 5],
      ["Advanced Math", "35% of test section, 13-15 questions", 4],
      ["Problem-Solving and Data Analysis", "15% of test section, 5-7 questions", 4],
      ["Geometry and Trigonometry", "15% of test section, 5-7 questions", 3],
    ],
  },
];

/** A printed number that is cut in two and falls away, and the number that takes its place. */
function Swap({ was, now, upTo }: { was: number; now: number; upTo: boolean }) {
  return (
    <span className={styles.swap}>
      <span className={styles.old} aria-hidden="true">
        <b data-half="top">{was}</b>
        <b data-half="low">{was}</b>
        <i />
      </span>
      <span className={styles.new}>
        {upTo && <small>Up to</small>}
        <b>{now}</b>
      </span>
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
  if (useSearchParams().get("gstate") !== "sell") return null;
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
  const upTo = program.key !== "pro";
  const term = plan?.terms?.[0];

  return (
    <section className={styles.ad} style={{ "--tint": program.tint } as CSSProperties}>
      <Seg value={sel} options={TABS} onChange={setSel} label="Program" />

      <div className={styles.report}>
        <header>
          <div>
            <b className={styles.mark}>SAT</b>
            <h3>Your Score Report</h3>
          </div>
          <dl>
            <dt>Name:</dt>
            <dd>{s.name || "Your name"}</dd>
            {test && (
              <>
                <dt>Test administration:</dt>
                <dd>{test.sitting}</dd>
                <dt>Test date:</dt>
                <dd>{test.on}</dd>
              </>
            )}
          </dl>
        </header>

        <div className={styles.card}>
          <h4>SAT Scores</h4>
          <div className={styles.cols} key={program.key}>
            <div className={styles.scores}>
              <small>Total score</small>
              <p className={styles.total}>
                <Swap was={score} now={Math.min(HIGH, score + program.points)} upTo={upTo} />
                <em>
                  400&ndash;
                  <br />
                  1600
                </em>
              </p>
              <small>Section scores</small>
              <p className={styles.sectionScore}>
                <span>Reading and Writing</span>
                <Swap was={half} now={Math.min(800, half + add)} upTo={false} />
                <em>200&ndash;800</em>
              </p>
              <p className={styles.sectionScore}>
                <span>Math</span>
                <Swap
                  was={score - half}
                  now={Math.min(800, score - half + program.points - add)}
                  upTo={false}
                />
                <em>200&ndash;800</em>
              </p>
            </div>
            <div className={styles.areas}>
              <b>Knowledge and Skills</b>
              <div>
                {AREAS.map((a) => (
                  <dl key={a.section}>
                    <dt>{a.section}</dt>
                    {a.rows.map(([name, share, level]) => (
                      <dd key={name}>
                        <b>{name}</b>
                        <small>({share})</small>
                        <span data-level={level}>
                          {[1, 2, 3, 4, 5, 6, 7].map((k) => (
                            <i key={k} data-on={k <= level || undefined} />
                          ))}
                        </span>
                      </dd>
                    ))}
                  </dl>
                ))}
              </div>
            </div>
          </div>
        </div>
        <p className={styles.fine}>Example. Not a College Board score report.</p>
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
            {plan.bullets.slice(0, 4).map((b) => (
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
