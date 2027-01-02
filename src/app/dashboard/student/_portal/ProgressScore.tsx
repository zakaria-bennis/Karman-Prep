"use client";

// Progress, the predicted score (founder, 2026-11-15): first and centered. It reads like a
// stock: one large number, a ticker under it, a line with a fading fill, and spans of time to choose.
//   - One total, large. Reading and Writing and Math sit inside it, smaller. Never a range, never a goal.
//   - Pressing a section swaps the graph (and the large number) to that section, and its button then says
//     Total, the way back. There are always two buttons, so none appears and pushes the rest.
//   - With room the six numbers stand under the score, beside the graph (`numbers`).
//   - Every line that changes as the graph is pointed at has its place kept: nothing on the page moves.
//   - The ticker is a signed number and its span in one weight and one color, like a stock app:
//     "+150 all time", "−30 past 7 days". Green up, red down. It is not a sentence. A score that has
//     not moved says "No change past 7 days": a bare 0 read as a score of nothing.
//   - Spans: 7 days, 2 weeks, 1 month, 3 months, 6 months, 1 year, all time. A span appears only once
//     the student has studied that long. The line and its fill turn red when the score fell over it.
//   - The line starts at the first exam, never before it: no part of the graph is empty.
//   - Both axes fit what is shown: the days and the scores each fill the graph.
//   - Full-length exams are marked at their real scores: a small point with a ring breathing out from
//     it. The point being looked at is gray.
//   - Pointing at (or dragging along, or arrowing through) the line turns the number above into that
//     day's: between two exams, the score of the last one (no other was ever given). Nothing floats over the graph, and there is no key.
//   - A prediction needs two full-length exams. Before that the same place says what to do next.
//   - The countdown shows only when the student has entered a test date: a dark badge inside the
//     top right corner, with the date under it. The days and the date are written in a color that
//     says how near the test is, with a shine that passes over them: blue when it is more than a
//     month away, gold within a month, red within a week (founder, 2026-11-16).
// Every number is a stand-in (progressData.ts). The demo bar switches between four made-up students so
// the scaling can be seen.
import { addDays } from "@/lib/dates/calendar-days";
import { useMemo, useState, type ReactNode } from "react";
import lib from "./library.module.css";
import { GoButton, Tile } from "./practice";
import styles from "./progress.module.css";
import { Graph, niceMarks, spanFor, type SpanKey } from "./ProgressGraph";
import { Spans } from "./ProgressSpans";
import {
  CHIPS,
  NAMES,
  dateOf,
  long,
  longest,
  predict,
  short,
  pointOf,
  saidOn,
  sectionsKnown,
  type Series,
  type Student,
  type StudentKey,
  BEFORE_EXAM,
} from "./progressData";
import { usePortalData, useStudent, useToday } from "./portalData";
import { askUpgrade } from "./upgradeStore";
import { useDailyTen } from "./useDailyTen";
import { maybeExamName } from "@/lib/exams/placement";
import { givenWords, giverOf } from "@/lib/portal/locks";

/** How near the test is, for the badge's color: within a week, within a month, or farther off. */
const nearness = (days: number) => (days <= 7 ? "week" : days <= 31 ? "month" : "far");

function Countdown({
  days,
  testDate,
  today,
}: {
  days: number;
  testDate: string | null;
  today: Date;
}) {
  // the days are counted once, on the server, from the Central day of this request
  // (src/lib/portal/progress.ts): the server and the browser show the same count, whatever the
  // browser's time zone or how long the page has been open. A real student's SAT is shown as written
  // ("2027-03-13"), so it never moves a day either.
  const written = testDate?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const on = written ? new Date(+written[1], +written[2] - 1, +written[3]) : addDays(today, days);
  // the SAT is behind them: no countdown at all, never "-1 days"
  if (days < 0) return null;
  // this year, as the count's own today: the SAT's day less the days left
  const year = addDays(on, -days).getFullYear();
  return (
    <p className={styles.countdown} data-near={nearness(days)}>
      <span>
        {days === 0 ? (
          "Your SAT is today"
        ) : (
          <>
            <b>{days}</b> {days === 1 ? "day" : "days"} to your SAT
          </>
        )}
      </span>
      {/* the year is said only when it is not this one */}
      <em>
        {long(on)}
        {on.getFullYear() !== year && `, ${on.getFullYear()}`}
      </em>
    </p>
  );
}

/** The score's place before there is a score. A prediction needs two full-length exams. Until then
 *  it says what to do next (founder, 2026-11-15): the Daily 10 first; a full-length exam is suggested
 *  once 100 questions are answered, and can be taken sooner; on the Free plan the score comes with
 *  Pro. */
function Waiting({
  student,
  answered,
  free,
}: {
  student: Student;
  answered: number;
  free: boolean;
}) {
  const taken = student.exams.length;
  const real = usePortalData();
  const giver = giverOf(real);
  const daily = useDailyTen();
  // the list of full-length exams knows which one is next and what the plan still opens
  const exams = () => real && window.location.assign("/learn/tests");
  if (free)
    return (
      <div className={styles.waiting}>
        <Tile name="exam" />
        <h2>
          {real && giver
            ? givenWords(giver, "score", real.planId).title
            : "Your predicted score comes with Pro"}
        </h2>
        {real && giver ? (
          <p>{givenWords(giver, "score", real.planId).say}</p>
        ) : (
          <GoButton
            onDone={() => {
              askUpgrade("score");
              return false;
            }}
          >
            Upgrade
          </GoButton>
        )}
      </div>
    );
  const ready = taken > 0 || answered >= BEFORE_EXAM;
  return (
    <div className={styles.waiting}>
      {daily.layer}
      <Tile name={ready ? "exam" : "daily"} />
      <h2>Take 2 full-length exams to see your predicted score</h2>
      {ready ? (
        <>
          <div
            className={styles.slots}
            role="img"
            aria-label={`${taken} of 2 taken${taken ? `, exam 1 score ${student.exams[0].score}` : ""}`}
          >
            {[0, 1].map((i) => (
              <i key={i} data-on={i < taken || undefined}>
                {student.exams[i]?.score}
              </i>
            ))}
          </div>
          <p>
            <b>{taken}</b> of 2 taken
          </p>
          <GoButton onDone={exams}>Start a full-length exam</GoButton>
        </>
      ) : (
        <>
          {/* how far along the first hundred questions are, as a band and a count */}
          <div
            className={styles.toExam}
            role="img"
            aria-label={`${answered} of ${BEFORE_EXAM} questions answered`}
          >
            <i style={{ width: `${Math.round((answered / BEFORE_EXAM) * 100)}%` }} />
          </div>
          <p>
            <b>{answered}</b> of {BEFORE_EXAM} questions before your first exam
          </p>
          <GoButton onDone={daily.start}>{daily.word}</GoButton>
          <button
            type="button"
            className={styles.sooner}
            onClick={() => {
              exams();
            }}
          >
            Take an exam now
          </button>
        </>
      )}
    </div>
  );
}

export default function ProgressScore({
  student: key,
  answered,
  free,
  wanted,
  onSpan,
  numbers = null,
}: {
  student: StudentKey;
  /** How many questions the student has answered so far. */
  answered: number;
  /** Whether the student is on the Free plan, which has no predicted score. */
  free: boolean;
  /** The span chosen for the whole Progress page: the numbers beside the score follow it too. */
  wanted: SpanKey | null;
  onSpan: (span: SpanKey) => void;
  /** The six numbers, to stand under the score with the graph beside them. */
  numbers?: ReactNode;
}) {
  const student: Student = useStudent(key);
  const testDate = usePortalData()?.testDate ?? null;
  return (
    <ScorePane
      key={key}
      student={student}
      testDate={testDate}
      today={useToday()}
      wanted={wanted}
      onSpan={onSpan}
      waiting={<Waiting student={student} answered={answered} free={free} />}
      numbers={numbers}
    />
  );
}

/** The score itself, from what it is given: the student's own page and their parent's draw this one. A parent's
 *  Progress leads with how far it has come (`come`); where it is now and the days left are on their Home. */
export function ScorePane({
  student,
  testDate,
  today,
  come = false,
  wanted,
  onSpan,
  waiting,
  numbers = null,
}: {
  student: Student;
  /** The SAT's date as written ("2027-03-13"). */
  testDate?: string | null;
  /** The day the countdown counts from; without it there is no countdown. */
  today?: Date;
  /** The large number is the distance: "+110" over "1200 to 1310". */
  come?: boolean;
  wanted: SpanKey | null;
  onSpan: (span: SpanKey) => void;
  /** What stands in the score's place before there is one. */
  waiting: ReactNode;
  numbers?: ReactNode;
}) {
  const all = useMemo(() => predict(student), [student]);
  const [series, setSeries] = useState<Series>("total");
  // an exam with only a total has no section scores: the total alone, never a made-up split
  const sections = sectionsKnown(student);
  const [at, setAt] = useState<number | null>(null);

  // a span is offered only once the student has studied that long: the choices grow with them. The
  // line never starts before the first exam, whatever the span.
  const history = student.days;
  const span = spanFor(wanted, history);
  const first0 = all[0]?.day ?? 0;
  const from = span.days === Infinity ? first0 : Math.max(first0, student.days - span.days);
  const points = useMemo(() => all.filter((p) => p.day >= from), [all, from]);
  const exams = useMemo(
    () => student.exams.filter((e) => e.day >= from).map(pointOf),
    [student, from]
  );
  // the numbers said are scores that were given; between two exams the line has none (progressData.ts)
  const said = useMemo(() => saidOn(student, points), [student, points]);
  /** A span that opens between two exams starts at the score held then, the one the change is counted from, and goes
   *  straight on to the next exam from there. */
  const drawn = points.map((p) => {
    const start = points[0].day;
    const next = exams[0]?.day ?? Infinity;
    if (!said[0] || p.day >= next) return p;
    const to = points.find((q) => q.day >= next);
    const t = to ? (p.day - start) / (to.day - start) : 0;
    const on = (k: Series) => said[0][k] + ((to ? to[k] : said[0][k]) - said[0][k]) * t;
    return { ...p, total: on("total"), rw: on("rw"), math: on("math") };
  });
  const latest = said[said.length - 1];
  const first = said[0];
  // the day pointed at on the graph, if any: the number above shows that day instead of today
  const shown = at === null ? latest : (said[at] ?? latest);
  const past = shown !== latest;
  const moved = shown ? shown[series] - first[series] : 0;
  const fell = latest ? latest[series] < first[series] : false;
  // which full-length exam, counted from 1, was taken on the day pointed at (0 for none)
  const examOn = past ? student.exams.findIndex((e) => e.day === shown.day) + 1 : 0;
  const since = first ? `since ${short(dateOf(student, first.day))}` : "";
  // how far, as a ticker's words; a score that has not moved is never a bare 0
  const step = moved > 0 ? `+${moved}` : moved < 0 ? `−${-moved}` : "No change";
  const choose = (next: Series) => {
    setSeries(next);
    setAt(null);
  };

  return (
    <section
      className={`${lib.glass} ${styles.score}`}
      aria-label="Predicted score"
      data-trend={fell ? "down" : "up"}
      data-wide={numbers !== null || undefined}
    >
      {today && student.testIn !== null && (
        <Countdown days={student.testIn} testDate={testDate ?? null} today={today} />
      )}

      {latest ? (
        <>
          <div className={styles.side}>
            <div className={styles.head}>
              <h2>
                {!come
                  ? NAMES[series]
                  : series === "total"
                    ? `Score ${since}`
                    : `${NAMES[series]} ${since}`}
              </h2>
              <p
                className={styles.total}
                data-long={(come && !moved) || undefined}
                data-room={past && !come ? longest(said.map((x) => String(x[series]))) : undefined}
              >
                {come ? step : shown[series]}
              </p>
              {/* the ticker: how far it has moved over the span, with a sign, green up and red down */}
              <p
                className={styles.ticker}
                data-way={moved > 0 ? "up" : moved < 0 ? "down" : "flat"}
              >
                {come
                  ? moved
                    ? `${first[series]} to ${shown[series]}`
                    : `Still ${shown[series]}`
                  : `${step} ${past ? since : span.said}`}
              </p>
              {/* the day pointed at, and the exam taken on it. The line's place is always kept, so sliding
                across the graph never moves what is below */}
              <p className={styles.examNote} aria-live="polite">
                {past && <span>{long(dateOf(student, shown.day))}</span>}
                {examOn > 0 && <span>{maybeExamName(student.exams[examOn - 1]?.form)}</span>}
              </p>
              {sections && (
                <div
                  className={`${styles.sections} ${styles.pair}`}
                  role="group"
                  aria-label="Score shown on the graph"
                >
                  {(["rw", "math"] as const).map((k) => {
                    // the section on the graph is the large number already: its button is the way back
                    const goes = series === k ? "total" : k;
                    return (
                      <button key={k} type="button" onClick={() => choose(goes)}>
                        {CHIPS[goes]}
                        <b>{shown[goes]}</b>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            {numbers}
          </div>

          <Spans
            id="score-span"
            history={history}
            span={span}
            onPick={(next) => {
              onSpan(next);
              setAt(null);
            }}
          />

          <Graph
            student={student}
            from={from}
            points={drawn.map((p, i) => ({ day: points[i].day, value: p[series] }))}
            stops={[points[0].day, ...exams.map((e) => e.day), student.days]}
            ticks={niceMarks(
              [...drawn, ...exams].map((p) => p[series]),
              series === "total"
                ? { least: 400, most: 1600, finest: 10 }
                : { least: 200, most: 800, finest: 10 }
            )}
            marked={exams.map((e) => ({ day: e.day, value: e[series] }))}
            label={NAMES[series]}
            // the sections are read aloud only when they are known, never a made-up split
            say={(i) =>
              sections
                ? `${said[i].total}. Reading and Writing ${said[i].rw}, Math ${said[i].math}.`
                : `${said[i].total}.`
            }
            at={at}
            setAt={setAt}
          />
        </>
      ) : (
        <>
          {numbers && <div className={styles.side}>{numbers}</div>}
          {waiting}
        </>
      )}
    </section>
  );
}
