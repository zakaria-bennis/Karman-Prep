"use client";

// MOCKUP (founder, 2026-12-19): what a Free or Practice student sees under Settings, Guarantee.
// A score report copied from College Board's own sample (the "SAT Sample Score Report" in their
// "Understanding SAT Scores" flyer; a crop is kept at
// .impeccable/mocks/pro-guarantee-2026-12-19/real-sample-report.png): the mark and "Your Score
// Report", the name and test lines at the right, the "SAT Scores" card with the scores at the left
// and Knowledge and Skills beside them. The printed score is cut in two, falls away, and the
// guaranteed score takes its place. The pill menu on top picks Pro, Cohort or Private; the plan's
// card beside the report is the website's card for that plan, in a color of its own, and holds the
// only button. It carries no College Board name or acorn and says it is an example. Design page
// only (?gstate=sell).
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

const SHORT = "Jan. Feb. Mar. Apr. May June July Aug. Sept. Oct. Nov. Dec.".split(" ");
const LONG =
  "January February March April May June July August September October November December".split(
    " "
  );
/** "2027-03-06" as the report prints it: "Mar. 6, 2027", and its sitting, "SAT March 2027". */
function printed(day: string) {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return { on: `${SHORT[m - 1]} ${d}, ${y}`, sitting: `SAT ${LONG[m - 1]} ${y}` };
}

/** The eight content domains as the report names them, with stand-in levels out of seven. */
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
      ["Problem Solving & Data Analysis", "15% of test section, 5-7 questions", 4],
      ["Geometry & Trigonometry", "15% of test section, 5-7 questions", 3],
    ],
  },
];

/** One score as the report prints it: the number, its scale on two lines, and the rounded box
 *  beside it. The printed number is cut in two and falls away; the guaranteed one lands, and the
 *  box says what was added. */
function Score({
  was,
  now,
  scale,
  spread,
  range,
}: {
  was: number;
  now: number;
  scale: [number, number];
  spread: number;
  range: string;
}) {
  const top = Math.min(scale[1], now);
  return (
    <>
      <p className={styles.score}>
        <span className={styles.swap}>
          <span className={styles.old} aria-hidden="true">
            <b data-half="top">{was}</b>
            <b data-half="low">{was}</b>
            <i />
          </span>
          <b className={styles.new}>{top}</b>
        </span>
        <em>
          {scale[0]}&ndash;
          <br />
          {scale[1]}
        </em>
        <span className={styles.box}>+{top - was}*</span>
      </p>
      <p className={styles.range}>
        <b>{range}:</b> {Math.max(scale[0], top - spread)}-{Math.min(scale[1], top + spread)}
      </p>
    </>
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
  const term = plan?.terms?.[0];

  return (
    // data-wide: the settings page gives this pane the rest of the screen's width
    <section className={styles.ad} data-wide="" style={{ "--tint": program.tint } as CSSProperties}>
      <Seg value={sel} options={TABS} onChange={setSel} label="Program" />

      <div className={styles.report}>
        <header>
          <div>
            <p className={styles.mark}>
              <i />
              <b>SAT</b>
            </p>
            <h3>Your Score Report</h3>
          </div>
          <p className={styles.who}>
            Name: <b>{s.name || "Your name"}</b>
            {test && (
              <>
                <br />
                Test administration: <b>{test.sitting}</b>
                <br />
                Test date: <b>{test.on}</b>
              </>
            )}
          </p>
        </header>

        <div className={styles.card}>
          <h4>SAT Scores</h4>
          <div className={styles.cols} key={program.key}>
            <div className={styles.scores}>
              <small>Total score</small>
              <div data-total="">
                <Score
                  was={score}
                  now={score + program.points}
                  scale={[400, 1600]}
                  spread={40}
                  range="Score Range"
                />
              </div>
              <small>Section scores</small>
              <span>Reading and Writing</span>
              <Score
                was={half}
                now={half + add}
                scale={[200, 800]}
                spread={30}
                range="Your Score Range"
              />
              <span data-next="">Math</span>
              <Score
                was={score - half}
                now={score - half + program.points - add}
                scale={[200, 800]}
                spread={30}
                range="Your Score Range"
              />
              <p className={styles.fine}>
                *{program.key === "pro" ? "The" : "Up to the"} points {plan?.name ?? program.tab}{" "}
                guarantees, or your money back.
              </p>
              <p className={styles.fine}>
                <b>Example.</b> Not a College Board score report.
              </p>
            </div>
            <div className={styles.areas}>
              <h5>Knowledge and Skills</h5>
              <p>View your performance across the 8 content domains measured on the SAT.</p>
              <div>
                {AREAS.map((a) => (
                  <dl key={a.section}>
                    <dt>{a.section}</dt>
                    {a.rows.map(([name, share, level]) => (
                      <dd key={name}>
                        {name}
                        <br />({share})
                        <span>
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
