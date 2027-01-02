"use client";
// The Exams page (founder, 2026-12-18: "I just don't like how it's a massive list. It doesn't tell
// you much"). One wide card holds the next exam: its name, Easy, Medium or Hard, how long it is, and when
// it opens: any day, three at most in any 7 days, and for Cohort and Private not on a class or session
// day (founder, 2026-12-19; src/lib/exams/start-rule.ts). The card says how many of the week's three
// are left and, when one is held back, when it opens; with the three used up its button brings back what the
// last exam cost (item 59; founder, 2026-12-25). With every exam taken the card says so and throws confetti
// (founder, 2026-12-30; ExamsDone.tsx). Under it, one card for each exam taken: the score with Reading and Math under it. The exams beyond the plan
// (Pro has 20; src/lib/exams/plan-exams.ts) are one row that opens the upgrade prompt.
// The logo's yellow is the only accent beside the level's soft color. For an admin there is a test switch.
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { actionExamList, actionExamReset, actionExamTestSwitch } from "@/app/learn/exam-actions";
import { ResumeIfKept } from "@/app/dashboard/student/_portal/play/ResumeIfKept";
import { usePlay } from "@/app/dashboard/student/_portal/play/usePlay";
import kit from "@/components/portal-kit/kit.module.css";
import { Go } from "@/components/quiz-flows/FlowStage";
import { UpgradePrompt } from "@/components/quiz-flows/UpgradePrompt";
import {
  examName,
  examPath,
  isPlacement,
  LEVEL_NAME,
  shownNumber,
  type ExamLevel,
} from "@/lib/exams/placement";
import { BREAK_SECONDS, MODULE_INFO, MODULE_ORDER } from "@/lib/exams/plan";
import type { ExamsPage } from "@/lib/exams/left-to-fix";
import type { ExamListItem } from "@/lib/exams/service";
import { dayKey, dayTime, dayWord, hasSessions } from "@/lib/exams/start-rule";
import { examLimitWords, givenWords, offersPro } from "@/lib/portal/locks";
import { useGiver } from "@/components/quiz-flows/given-by";
import { UNREAD_WORDS } from "@/app/dashboard/student/_portal/DidntLoad";
import { ExamFix } from "./ExamFix";
import { ExamIntro } from "./ExamIntro";
import { ExamsDone } from "./ExamsDone";
import { ClockIcon, CupIcon, ListIcon, LockIcon } from "./exam-icons";
import { browserZone, dayDate, until, untilParts } from "./format";
import s from "./exam-list.module.css";
import { prefersStill } from "@/lib/painting/motion";

const MINUTES = MODULE_ORDER.reduce((sum, key) => sum + MODULE_INFO[key].minutes, 0);
const QUESTIONS = MODULE_ORDER.reduce((sum, key) => sum + MODULE_INFO[key].size, 0);
const LENGTH = `${Math.floor(MINUTES / 60)} h ${MINUTES % 60} min`;

/** "Exam 4" or "Placement": the short name the big type and the cards use. */
const shortName = (form: number) => (isPlacement(form) ? "Placement" : examName(form, true));

/** "Exam 6", or "Exams 6 to 20" for several in a row. */
const span = (exams: readonly ExamListItem[]) =>
  exams.length === 1
    ? examName(exams[0].form, true)
    : `Exams ${shownNumber(exams[0].form)} to ${shownNumber(exams[exams.length - 1].form)}`;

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

/** Easy, Medium or Hard in a soft green, clay or rose; only the word is colored, never the card
 *  (founder, 2026-12-28). */
const Level = ({ level }: { level: ExamLevel }) => (
  <span className={s.level} data-level={level}>
    {LEVEL_NAME[level]}
  </span>
);

function Taken({ exam, zone }: { exam: ExamListItem; zone: string }) {
  return (
    <li>
      <Link className={`${s.glass} ${s.card}`} href={examPath(exam.form)}>
        <span className={s.cardName}>
          {shortName(exam.form)}
          {exam.level && <Level level={exam.level} />}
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
  asOf,
  fixed = false,
}: {
  canTest: boolean;
  /** The list as the server read it, so the page never says it is loading. */
  initial: ExamsPage | null;
  /** When it was read: the first drawing counts from it, the same on the server and here. */
  asOf: number;
  /** A made-up list (/dev/exam-list): never read again from the server. */
  fixed?: boolean;
}) {
  const giver = useGiver();
  const [data, setData] = useState<ExamsPage | null>(initial);
  /** The list could not be read; `retry` when asking again may help. */
  const [error, setError] = useState<{ text: string; retry: boolean } | null>(null);
  const [reading, setReading] = useState(false);
  const [now, setNow] = useState(asOf);
  /** "See plans" or "See Pro" was pressed: show the upgrade prompt. */
  const [asked, setAsked] = useState(false);
  const offer = useRef<HTMLElement>(null);

  const load = useCallback(async () => {
    setReading(true);
    let res: Awaited<ReturnType<typeof actionExamList>> | null = null;
    try {
      res = await actionExamList({ timeZone: browserZone() });
    } catch {
      // offline, the ask itself fails and has no answer
    }
    setReading(false);
    if (res?.ok) {
      setData(res.value);
      setError(null);
    } else if (res?.kind === "state") setError({ text: res.error, retry: false });
    else setError({ text: UNREAD_WORDS, retry: true });
  }, []);

  // the last exam's mistakes open over the page; however that was left, what is still to fix is read again
  const recount = () => {
    if (!fixed)
      actionExamList({ timeZone: browserZone() }).then(
        (r) => r.ok && setData(r.value),
        () => undefined
      );
  };
  const { layer, play } = usePlay(undefined, recount);

  useEffect(() => {
    if (!fixed) void load();
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(tick);
  }, [load, fixed]);

  // a list already on the page stays there when reading it again fails
  if (!data)
    return (
      <div className={s.page} aria-busy={error ? undefined : "true"}>
        <h1 className={s.title}>Exams</h1>
        {error && (
          <section className={`${s.glass} ${s.error}`} role="alert">
            <p>{error.text}</p>
            {error.retry && (
              <button
                type="button"
                className={kit.go}
                disabled={reading}
                aria-busy={reading || undefined}
                onClick={() => void load()}
              >
                Try again
              </button>
            )}
          </section>
        )}
      </div>
    );

  const { hold, week, zone, fix } = data;
  const item = (form: number) => data.exams.find((e) => e.form === form);
  // the exam the big card is about: one still running, or else the next in order
  const form = data.running ?? data.next;
  const running = data.running !== null;
  // the next exam is beyond the plan
  const limitReached = !running && data.next !== null && item(data.next)?.status === "upgrade";
  const pro = !giver && offersPro(data.access.planId);
  // the week's count held it when the page was read; once that moment passes it reads as open (the
  // server decides again at the start)
  const waiting = hold?.why === "week" ? new Date(hold.opensAt).getTime() - now : 0;
  const held = hold !== null && !(hold.why === "week" && waiting <= 0);
  const left = hold?.why === "week" && !held ? 1 : week.left;
  // the placement exam is never held back, so nothing is said of the week before it; nor when the
  // next exam is beyond the plan, or one is still running
  const weekly = !running && !limitReached && data.next !== null && !isPlacement(data.next);
  // Cohort and Private: the tutor says when each exam is taken
  const tutored = weekly && hasSessions(data.access.planId);
  /** "Monday at 4:10 pm", "tomorrow", "Thursday": when a held exam opens. */
  const opens = !hold
    ? ""
    : hold.why === "week"
      ? dayTime(hold.opensAt, zone).replace(", ", " at ")
      : dayWord(hold.opensOn, dayKey(now, zone)).replace(/^on /, "");
  const taken = data.exams
    .filter((e) => (e.status === "done" || e.status === "in-progress") && e.form !== data.running)
    .reverse();
  const locked = data.exams.filter((e) => e.status === "upgrade");
  // what the plan opens once the placement exam is taken
  const after =
    form !== null && isPlacement(form)
      ? data.exams.filter(
          (e) => !isPlacement(e.form) && (e.status === "later" || e.status === "next")
        )
      : [];
  const numbered = data.exams.filter((e) => !isPlacement(e.form));
  const allDone =
    form === null && numbered.length > 0 && numbered.every((e) => e.status === "done");
  const level = form === null ? null : (item(form)?.level ?? null);

  const ask = () => {
    setAsked(true);
    // the prompt opens under the cards: bring it into view, so the press is answered
    requestAnimationFrame(() =>
      offer.current?.scrollIntoView({
        block: "center",
        behavior: prefersStill() ? "auto" : "smooth",
      })
    );
  };

  return (
    <div className={s.page}>
      <h1 className={s.title}>Exams</h1>

      {form !== null && (
        <section className={`${s.glass} ${s.hero}`} aria-label={examName(form)}>
          <div className={s.about}>
            {data.picked && <p className={s.chip}>Scheduled by your tutor</p>}
            <h2 className={s.name}>
              {shortName(form)}
              {level && <Level level={level} />}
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

          {weekly && (
            <div className={s.when}>
              <p className={s.day}>
                {!held
                  ? "Open today"
                  : hold.why === "week"
                    ? "Opens in"
                    : hold.kind === "class"
                      ? "Class today"
                      : "Session today"}
              </p>
              {held && hold.why === "week" ? (
                <Countdown ms={waiting} label={`Opens in ${until(waiting)}, ${opens}`} />
              ) : (
                <p className={s.week}>
                  <b>
                    {left} of {week.limit}
                  </b>
                  left this week
                </p>
              )}
            </div>
          )}

          <div className={s.act}>
            {running ? (
              <>
                <Go href={examPath(form)}>Back to {examName(form, true)}</Go>
                <span className={s.note}>Its clock is still running.</span>
              </>
            ) : limitReached ? (
              pro ? (
                <Go onClick={ask}>See Pro</Go>
              ) : (
                <>
                  <span className={s.wait}>
                    <LockIcon size={16} />
                    Locked
                  </span>
                  <span className={s.note}>
                    {
                      (giver
                        ? givenWords(giver, "exam", data.access.planId)
                        : examLimitWords(data.access.planId)
                      ).title
                    }
                  </span>
                </>
              )
            ) : !held ? (
              <>
                <Go href={examPath(form)}>
                  {isPlacement(form) ? "Start the placement exam" : `Start ${examName(form, true)}`}
                </Go>
                {data.opensWith === "test-switch" && (
                  <span className={s.note}>Open by the test switch.</span>
                )}
              </>
            ) : hold.why === "week" && fix ? (
              <div className={s.until}>
                <p>
                  Until then, from{" "}
                  {isPlacement(fix.form) ? "the placement exam" : examName(fix.form, true)}
                </p>
                <ExamFix
                  left={fix.left}
                  onFix={(from) => play({ kind: "review", exam: fix.form }, from)}
                />
              </div>
            ) : (
              <>
                <span className={s.wait}>
                  <LockIcon size={16} />
                  Opens {opens}
                </span>
                {hold.why === "week" && (
                  <span className={s.note}>
                    {week.limit} of {week.limit} started this week
                  </span>
                )}
              </>
            )}
          </div>
        </section>
      )}

      {allDone && (
        <ExamsDone
          count={numbered.length}
          onReview={fix && ((from) => play({ kind: "review", exam: fix.form }, from))}
        />
      )}

      {after.length > 0 && (
        <section className={`${s.glass} ${s.locked}`} aria-label="Exams after the placement exam">
          <span className={s.round}>
            <LockIcon size={20} />
          </span>
          <p className={s.opens}>
            <span className={s.lockedName}>{span(after)}</span>
            <span>{after.length === 1 ? "Opens" : "Open"} after the placement exam</span>
          </p>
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
          <span className={s.lockedName}>{span(locked)}</span>
          {pro && <span className={s.tag}>Pro</span>}
          {pro && !limitReached && (
            <button type="button" className={`${kit.quiet} ${s.see}`} onClick={ask}>
              See Pro
            </button>
          )}
        </section>
      )}

      {asked && pro && (
        <section ref={offer} className={`${s.glass} ${s.offer}`}>
          <UpgradePrompt
            why="exam"
            planId={data.access.planId}
            cohortOpens={data.access.cohortOpens}
          />
        </section>
      )}

      {canTest && (
        <div className={`${s.glass} ${s.test}`}>
          <span>Admin test switch: {data.access.testSwitch ? "no limits on starting" : "off"}</span>
          <button
            type="button"
            onClick={async () => {
              await actionExamTestSwitch({ on: !data.access.testSwitch });
              await load();
            }}
          >
            {data.access.testSwitch ? "Turn off" : "Lift the limits"}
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

      {weekly && <ExamIntro tutored={tutored} />}
      {layer}
      {!fixed && <ResumeIfKept examOnly onClosed={recount} />}
    </div>
  );
}
