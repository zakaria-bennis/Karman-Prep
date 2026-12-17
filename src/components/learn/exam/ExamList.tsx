"use client";
// The twenty full-length exams (founder, 2026-11-22: "Full-length exam 1" to "20", "Exam 1" on phones),
// whether one can be started now (Saturday, 6 am to midnight, in the student's own time zone), an Exam
// pass when the window is closed, and for an admin or development a test switch. An exam beyond the
// student's plan (Practice has 5, Pro 20; src/lib/exams/plan-exams.ts) is locked, and tapping it opens
// the upgrade prompt.
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Go } from "@/components/quiz-flows/FlowStage";
import { actionExamList, actionExamReset, actionExamTestSwitch } from "@/app/learn/exam-actions";
import type { ExamList as ExamListData } from "@/lib/exams/service";
import { browserZone, dayTime, until, zoneName } from "./format";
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

  const zone = data.window.zone;
  const opens = new Date(data.window.opensAt).getTime();
  const closes = new Date(data.window.closesAt).getTime();
  const open = data.window.anyDay || (data.window.open && now < closes);
  // the next exam is beyond the plan
  const limitReached =
    data.next !== null && data.exams.some((e) => e.form === data.next && e.status === "upgrade");
  const offers = upgradesFor(data.access.planId, "exam");

  return (
    <section className={s.pane}>
      <div className={s.head}>
        <h1 className={s.title}>Full-length exams</h1>
      </div>

      {/* a first exam opens on any day, so nothing is said about Saturday; nor when the next exam is
          beyond the plan */}
      {data.window.anyDay || limitReached ? null : (
        <div className={`${s.window} ${open ? s.windowOpen : ""}`} role="status">
          <span className={s.dot} aria-hidden="true" />
          {open ? (
            <span>Open until midnight, {until(closes - now)} left to start</span>
          ) : (
            <span>
              Opens {dayTime(data.window.opensAt, zone)}, in {until(opens - now)}
            </span>
          )}
          <span className={s.windowNote}>{zoneName(zone)}</span>
        </div>
      )}

      {data.running !== null && (
        <div className={`${s.actions} ${s.dock}`}>
          <Go href={`/learn/exam/${data.running}`}>Back to {examName(data.running, true)}</Go>
          <span className={s.windowNote}>Its clock is still running.</span>
        </div>
      )}

      {data.running === null && data.next !== null && !limitReached && data.opensWith && (
        <div className={`${s.actions} ${s.dock}`}>
          <Go href={`/learn/exam/${data.next}`}>
            {data.opensWith === "pass"
              ? `Use an Exam pass for ${examName(data.next, true)}`
              : isPlacement(data.next)
                ? "Start the placement exam"
                : `Start ${examName(data.next, true)}`}
          </Go>
          {data.opensWith === "pass" && (
            <span className={s.windowNote}>
              You have {data.passes} Exam pass{data.passes === 1 ? "" : "es"}.
            </span>
          )}
          {data.opensWith === "test-switch" && (
            <span className={s.windowNote}>Open by the test switch.</span>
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
        <p className={s.windowNote} role="status">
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
                      ? open || data.opensWith
                        ? "Next"
                        : "Next, on Saturday"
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
    </section>
  );
}
