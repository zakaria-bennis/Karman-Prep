"use client";
// The twenty full-length exams (founder, 2026-11-22: "Full-length exam 1" to "20", "Exam 1" on phones),
// how many of the week's three are left and, with none left or a class or session today, when the next
// one opens (src/lib/exams/start-rule.ts), and for an admin or development a test switch. An exam
// beyond the student's plan (Practice has 5, Pro 20; src/lib/exams/plan-exams.ts) is locked, and tapping it opens
// the upgrade prompt.
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Go } from "@/components/quiz-flows/FlowStage";
import { actionExamList, actionExamReset, actionExamTestSwitch } from "@/app/learn/exam-actions";
import type { ExamList as ExamListData } from "@/lib/exams/service";
import { browserZone, until, zoneName } from "./format";
import { dayKey, dayTime, dayWord } from "@/lib/exams/start-rule";
import s from "./exam.module.css";
import { examName, isPlacement } from "@/lib/exams/placement";
import { upgradesFor } from "@/lib/portal/locks";
import { UpgradePrompt } from "@/components/quiz-flows/UpgradePrompt";

export function ExamList({
  canTest,
  initial,
}: {
  canTest: boolean;
  /** The list as the server read it, so the page never says it is loading. */
  initial: ExamListData | null;
}) {
  const [data, setData] = useState<ExamListData | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  /** A locked exam was tapped: show the upgrade prompt. */
  const [asked, setAsked] = useState(false);
  /** An exam that waits its turn was tapped: say that exams go in order. */
  const [told, setTold] = useState(false);
  const offer = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const res = await actionExamList({ timeZone: browserZone() });
    if (res.ok) setData(res.value);
    else setError(res.error);
  }, []);

  useEffect(() => {
    void load();
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(tick);
  }, [load]);

  if (error)
    return (
      <section className={`${s.pane} ${s.narrow}`}>
        <h1 className={s.title}>Full-length exams</h1>
        <p className={s.error}>{error}</p>
      </section>
    );
  if (!data)
    return (
      <section className={`${s.pane} ${s.narrow}`} aria-busy="true">
        <h1 className={s.title}>Full-length exams</h1>
      </section>
    );

  const { hold, week, zone } = data;
  // the week's count held it when the page was read; once that moment passes it reads as open (the
  // server decides again at the start)
  const waiting = hold?.why === "week" ? new Date(hold.opensAt).getTime() - now : 0;
  const held = hold !== null && !(hold.why === "week" && waiting <= 0);
  const left = hold?.why === "week" && !held ? 1 : week.left;
  /** "tomorrow", "Thursday": the day the next exam opens, for the list. */
  const opensDay = !hold
    ? ""
    : hold.why === "week"
      ? dayTime(hold.opensAt, zone).split(",")[0]
      : dayWord(hold.opensOn, dayKey(now, zone)).replace(/^on /, "");
  // the next exam is beyond the plan
  const limitReached =
    data.next !== null && data.exams.some((e) => e.form === data.next && e.status === "upgrade");
  const offers = upgradesFor(data.access.planId, "exam");

  return (
    <section className={s.pane}>
      <div className={s.head}>
        <h1 className={s.title}>Full-length exams</h1>
      </div>

      {/* the placement exam is never held back, so nothing is said of the week before it; nor when
          the next exam is beyond the plan, or every exam is taken */}
      {data.next === null || isPlacement(data.next) || limitReached ? null : (
        <div className={`${s.week} ${held ? "" : s.weekOpen}`} role="status">
          <span className={s.dot} aria-hidden="true" />
          {!held ? (
            <>
              <span>
                {left} of {week.limit} exams left this week
              </span>
              <span className={s.note}>{week.limit} in any 7 days</span>
            </>
          ) : hold.why === "week" ? (
            <>
              <span>
                No exams left this week. Your next one opens {dayTime(hold.opensAt, zone)}, in{" "}
                {until(waiting)}
              </span>
              <span className={s.note}>{zoneName(zone)}</span>
            </>
          ) : (
            <span>
              You have a {hold.kind} today. Exams open again{" "}
              {dayWord(hold.opensOn, dayKey(now, zone))}
            </span>
          )}
        </div>
      )}

      {data.running !== null && (
        <div className={`${s.actions} ${s.dock}`}>
          <Go href={`/learn/exam/${data.running}`}>Back to {examName(data.running, true)}</Go>
          <span className={s.note}>Its clock is still running.</span>
        </div>
      )}

      {data.running === null && data.next !== null && !limitReached && !held && (
        <div className={`${s.actions} ${s.dock}`}>
          <Go href={`/learn/exam/${data.next}`}>
            {isPlacement(data.next)
              ? "Start the placement exam"
              : `Start ${examName(data.next, true)}`}
          </Go>
          {data.opensWith === "test-switch" && (
            <span className={s.note}>Open by the test switch.</span>
          )}
        </div>
      )}
      {(asked || (limitReached && data.running === null)) && offers.length > 0 && (
        <div ref={offer}>
          <UpgradePrompt why="exam" offers={offers} />
        </div>
      )}

      {/* the words the server uses when an exam is opened out of turn (lib/exams/service.ts) */}
      {told && data.next !== null && (
        <p className={s.note} role="status">
          Exams go in order. Your next one is {examName(data.next, true)}.
        </p>
      )}

      <ol className={s.list} aria-label="Exams">
        {data.exams.map((exam) => {
          const body = (
            <>
              <span className={s.examName}>
                <span className={s.long}>{examName(exam.form)}</span>
                <span className={s.short}>{examName(exam.form, true)}</span>
              </span>
              {exam.status === "done" ? (
                <span className={s.examScore}>{exam.total}</span>
              ) : (
                <span className={s.examState}>
                  {exam.status === "in-progress"
                    ? "In progress"
                    : exam.status === "next"
                      ? held
                        ? `Next, ${opensDay}`
                        : "Next"
                      : "Locked"}
                </span>
              )}
            </>
          );
          return (
            <li key={exam.form}>
              {exam.status === "done" || exam.status === "in-progress" ? (
                <Link
                  className={s.exam}
                  data-status={exam.status}
                  href={`/learn/exam/${exam.form}`}
                >
                  {body}
                </Link>
              ) : exam.status === "upgrade" && offers.length > 0 ? (
                <button
                  type="button"
                  className={s.exam}
                  data-status="later"
                  onClick={() => {
                    setAsked(true);
                    // the offer is often already on the page, above the list: bring it into view,
                    // so the tap is answered (walk, 2026-12-01: a locked exam did nothing)
                    requestAnimationFrame(() =>
                      offer.current?.scrollIntoView({
                        block: "center",
                        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                          ? "auto"
                          : "smooth",
                      })
                    );
                  }}
                >
                  {body}
                </button>
              ) : exam.status === "later" ? (
                <button
                  type="button"
                  className={s.exam}
                  data-status={exam.status}
                  onClick={() => setTold(true)}
                >
                  {body}
                </button>
              ) : (
                <div className={s.exam} data-status={exam.status}>
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {canTest && (
        <div className={s.test}>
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
    </section>
  );
}
