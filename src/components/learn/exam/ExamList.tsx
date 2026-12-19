"use client";
// The Exams page (founder, 2026-12-18: "I just don't like how it's a massive list. It doesn't tell
// you much"). One wide card holds the next exam: its name, Standard or Hard, how long it is, and when
// it opens (Saturday, 6 am to midnight, in the student's own time zone) with a countdown. Under it,
// one card for each exam taken: the score with Reading and Math under it. The exams beyond the plan
// (Practice has 5, Pro 20; src/lib/exams/plan-exams.ts) are one row that opens the upgrade prompt.
// The logo's yellow is the only accent. For an admin or development there is a test switch.
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { actionExamList, actionExamReset, actionExamTestSwitch } from "@/app/learn/exam-actions";
import { PASSES } from "@/app/dashboard/student/_portal/rewardsData";
import kit from "@/components/portal-kit/kit.module.css";
import { Go } from "@/components/quiz-flows/FlowStage";
import { UpgradePrompt } from "@/components/quiz-flows/UpgradePrompt";
import { examName, isPlacement } from "@/lib/exams/placement";
import { BREAK_SECONDS, MODULE_INFO, MODULE_ORDER } from "@/lib/exams/plan";
import type { ExamList as ExamListData, ExamListItem } from "@/lib/exams/service";
import { upgradesFor } from "@/lib/portal/locks";
import { ExamDayIntro } from "./ExamDayIntro";
import { ClockIcon, CupIcon, ListIcon, LockIcon } from "./exam-icons";
import { browserZone, dayDate, dayTime, until, untilParts } from "./format";
import s from "./exam-list.module.css";

const MINUTES = MODULE_ORDER.reduce((sum, key) => sum + MODULE_INFO[key].minutes, 0);
const QUESTIONS = MODULE_ORDER.reduce((sum, key) => sum + MODULE_INFO[key].size, 0);
const LENGTH = `${Math.floor(MINUTES / 60)} h ${MINUTES % 60} min`;
const PASS_PRICE = PASSES.find((p) => p.icon === "exam")?.price ?? 0;
const REWARDS = "/dashboard/student?page=rewards";

/** "Exam 4" or "Placement": the short name the big type and the cards use. */
const shortName = (form: number) => (isPlacement(form) ? "Placement" : examName(form, true));
const LEVEL = { standard: "Standard", hard: "Hard" } as const;

/** A section score as a share of its bar: 200 is empty, 800 is full. */
const share = (score: number) => `${Math.min(100, Math.max(0, ((score - 200) / 600) * 100))}%`;

/** The wait in boxes. The server and the browser read the clock a moment apart, so a box may differ
 *  by a minute as the page wakes: that is expected (suppressHydrationWarning), and the page reads the
 *  clock again as soon as it is awake. */
function Countdown({ ms, label }: { ms: number; label: string }) {
  return (
    <div className={s.count} role="timer" aria-label={label} suppressHydrationWarning>
      {untilParts(ms).map((part, index) => (
        <div key={index} aria-hidden="true">
          <b suppressHydrationWarning>{part.n}</b>
          <span suppressHydrationWarning>{part.unit}</span>
        </div>
      ))}
    </div>
  );
}

function Taken({ exam, zone }: { exam: ExamListItem; zone: string }) {
  return (
    <li>
      <Link className={`${s.glass} ${s.card}`} href={`/learn/exam/${exam.form}`}>
        <span className={s.cardName}>
          {shortName(exam.form)}
          {exam.level && <span className={s.cardLevel}>{LEVEL[exam.level]}</span>}
        </span>
        <span className={s.cardDate}>
          {exam.completedAt ? dayDate(exam.completedAt, zone, true) : "In progress"}
        </span>
        {exam.total !== null && <span className={s.cardScore}>{exam.total}</span>}
        {exam.reading !== null && exam.math !== null && (
          <span className={s.bars}>
            {(
              [
                ["Reading", exam.reading],
                ["Math", exam.math],
              ] as const
            ).map(([name, score]) => (
              <span className={s.bar} key={name}>
                <span>{name}</span>
                <i aria-hidden="true">
                  <u style={{ width: share(score) }} />
                </i>
                <b>{score}</b>
              </span>
            ))}
          </span>
        )}
      </Link>
    </li>
  );
}

export function ExamList({
  canTest,
  initial,
  fixed = false,
}: {
  canTest: boolean;
  /** The list as the server read it, so the page never says it is loading. */
  initial: ExamListData | null;
  /** A made-up list (/dev/exam-list): never read again from the server. */
  fixed?: boolean;
}) {
  const [data, setData] = useState<ExamListData | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  /** "See plans" or "See Pro" was pressed: show the upgrade prompt. */
  const [asked, setAsked] = useState(false);
  const offer = useRef<HTMLElement>(null);

  const load = useCallback(async () => {
    const res = await actionExamList({ timeZone: browserZone() });
    if (res.ok) setData(res.value);
    else setError(res.error);
  }, []);

  useEffect(() => {
    if (!fixed) void load();
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(tick);
  }, [load, fixed]);

  if (error || !data)
    return (
      <div className={s.page} aria-busy={error ? undefined : "true"}>
        <h1 className={s.title}>Exams</h1>
        {error && (
          <p className={`${s.glass} ${s.error}`} role="alert">
            {error}
          </p>
        )}
      </div>
    );

  const zone = data.window.zone;
  const opens = new Date(data.window.opensAt).getTime();
  const closes = new Date(data.window.closesAt).getTime();
  const windowOpen = data.window.open && now < closes;
  const item = (form: number) => data.exams.find((e) => e.form === form);
  // the exam the big card is about: one still running, or else the next in order
  const form = data.running ?? data.next;
  const running = data.running !== null;
  // the next exam is beyond the plan
  const limitReached = !running && data.next !== null && item(data.next)?.status === "upgrade";
  const offers = upgradesFor(data.access.planId, "exam");
  // a first exam opens on any day, so nothing is said about Saturday
  const saturday = !data.window.anyDay && !running;
  const canStart = !running && !limitReached && data.next !== null && data.opensWith !== null;
  const byPass = canStart && data.opensWith === "pass";
  const taken = data.exams
    .filter((e) => (e.status === "done" || e.status === "in-progress") && e.form !== data.running)
    .reverse();
  const locked = data.exams.filter((e) => e.status === "upgrade");
  const level = form === null ? null : (item(form)?.level ?? null);

  const ask = () => {
    setAsked(true);
    // the prompt opens under the cards: bring it into view, so the press is answered
    requestAnimationFrame(() =>
      offer.current?.scrollIntoView({
        block: "center",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      })
    );
  };

  return (
    <div className={s.page}>
      <h1 className={s.title}>Exams</h1>

      {form !== null && (
        <section className={`${s.glass} ${s.hero}`} aria-label={examName(form)}>
          <div className={s.about}>
            {saturday && <p className={s.chip}>Saturdays · 6 am to midnight</p>}
            <h2 className={s.name}>
              {shortName(form)}
              {level && <span className={s.tag}>{LEVEL[level]}</span>}
            </h2>
            <ul className={s.facts}>
              <li>
                <ClockIcon />
                {LENGTH}
              </li>
              <li>
                <ListIcon />
                {QUESTIONS} questions
              </li>
              <li>
                <CupIcon />
                {BREAK_SECONDS / 60}-minute break
              </li>
            </ul>
          </div>

          {saturday && !limitReached && (
            <div className={s.when}>
              <p className={s.day}>
                {windowOpen ? "Open today" : dayDate(data.window.opensAt, zone)}
              </p>
              {windowOpen ? (
                <Countdown
                  ms={closes - now}
                  label={`Open until midnight, ${until(closes - now)} left to start`}
                />
              ) : (
                <Countdown ms={opens - now} label={`Opens in ${until(opens - now)}`} />
              )}
            </div>
          )}

          <div className={s.act}>
            {running ? (
              <>
                <Go href={`/learn/exam/${form}`}>Back to {examName(form, true)}</Go>
                <span className={s.note}>Its clock is still running.</span>
              </>
            ) : limitReached ? (
              <Go onClick={ask}>{offers.length > 1 ? "See plans" : "See Pro"}</Go>
            ) : canStart && !byPass ? (
              <>
                <Go href={`/learn/exam/${form}`}>
                  {isPlacement(form) ? "Start the placement exam" : `Start ${examName(form, true)}`}
                </Go>
                {data.opensWith === "test-switch" && (
                  <span className={s.note}>Open by the test switch.</span>
                )}
              </>
            ) : (
              <>
                <span className={s.wait}>
                  <LockIcon size={16} />
                  Opens {dayTime(data.window.opensAt, zone).replace(", ", " at ")}
                </span>
                <span className={s.note}>
                  {byPass ? (
                    <>
                      <Link href={`/learn/exam/${form}`}>Use an Exam pass</Link> · {data.passes}{" "}
                      left
                    </>
                  ) : (
                    <>
                      <Link href={REWARDS}>Get an Exam pass</Link> ·{" "}
                      {PASS_PRICE.toLocaleString("en-US")} coins
                    </>
                  )}
                </span>
              </>
            )}
          </div>
        </section>
      )}

      {taken.length > 0 && (
        <ol className={s.taken} aria-label="Exams taken">
          {taken.map((exam) => (
            <Taken key={exam.form} exam={exam} zone={zone} />
          ))}
        </ol>
      )}

      {locked.length > 0 && (
        <section className={`${s.glass} ${s.locked}`} aria-label="Exams on a larger plan">
          <span className={s.round}>
            <LockIcon size={20} />
          </span>
          <span className={s.lockedName}>
            {locked.length === 1
              ? examName(locked[0].form, true)
              : `Exams ${locked[0].form} to ${locked[locked.length - 1].form}`}
          </span>
          {offers.length > 0 && (
            <span className={s.tag}>{offers.length > 1 ? "Practice and Pro" : "Pro"}</span>
          )}
          {offers.length > 0 && !limitReached && (
            <button type="button" className={`${kit.quiet} ${s.see}`} onClick={ask}>
              {offers.length > 1 ? "See plans" : "See Pro"}
            </button>
          )}
        </section>
      )}

      {asked && offers.length > 0 && (
        <section ref={offer} className={`${s.glass} ${s.offer}`}>
          <UpgradePrompt why="exam" offers={offers} />
        </section>
      )}

      {canTest && (
        <div className={`${s.glass} ${s.test}`}>
          <span>Admin test switch: {data.access.testSwitch ? "exams open every day" : "off"}</span>
          <button
            type="button"
            onClick={async () => {
              await actionExamTestSwitch({ on: !data.access.testSwitch });
              await load();
            }}
          >
            {data.access.testSwitch ? "Turn off" : "Open exams today"}
          </button>
          {data.exams
            .filter((e) => e.status === "done" || e.status === "in-progress")
            .slice(-1)
            .map((e) => (
              <button
                key={e.form}
                type="button"
                onClick={async () => {
                  await actionExamReset({ form: e.form });
                  await load();
                }}
              >
                Reset {examName(e.form, true)}
              </button>
            ))}
        </div>
      )}

      {saturday && !limitReached && <ExamDayIntro />}
    </div>
  );
}
