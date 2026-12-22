"use client";

// Session mode, to teach from and to share on screen. The plan runs down the left as steps, each with
// the questions the student missed on that skill; what they flagged and their other misses follow
// (src/lib/tutor-portal/steps.ts). The question is at the right with its answer hidden, and one button
// carries the whole session: Show answer, Next question, Next skill, End session. Ending opens the
// session's status in Chat's Statuses.
//   ?student=<clerk id>&session=<booking id>   a Private session
//   ?student=<clerk id>&session=review          the same questions with no booking
import { useMemo, useState } from "react";
import { fromReal, type Asked } from "@/app/dashboard/student/_portal/mistakeLogData";
import mlog from "@/app/dashboard/student/_portal/mistakeLog.module.css";
import { useClock } from "@/app/dashboard/student/_portal/homeworkMotion";
import { buildSkills } from "@/app/dashboard/student/_portal/skills72";
import { glass } from "@/components/portal-kit/kit";
import kit from "@/components/portal-kit/kit.module.css";
import { stepsOf, type Step } from "@/lib/tutor-portal/steps";
import type { StudentView } from "@/lib/tutor-portal/types";
import { actionAnswerFlag } from "./actions";
import { Chev, Empty, Head } from "./Bits";
import { markDone } from "./doneToday";
import type { Go } from "./go";
import { StartZoom } from "./StartZoom";
import { TeachQuestion } from "./TeachQuestion";
import { DOOR_MS, useTutor } from "./tutorData";
import { usePlan } from "./usePlan";
import { useStudentView } from "./useStudentView";
import s from "./session.module.css";
import t from "./tutor.module.css";

type Question = Asked & { skill: string };

export default function SessionMode({
  clerkId,
  bookingId,
  onGo,
}: {
  clerkId: string;
  bookingId: string;
  onGo: Go;
}) {
  const [got, again] = useStudentView(clerkId);
  const real = bookingId !== "review";
  const title = real ? "Session" : "Questions";
  const back = {
    label: got.state === "ready" ? got.view.first : "Student",
    go: () => onGo({ student: clerkId }),
  };
  if (got.state === "loading")
    return (
      <div className={t.page}>
        <Head title={title} back={back} />
      </div>
    );
  if (got.state === "error")
    return (
      <div className={t.page}>
        <Head title={title} back={back} />
        <section className={`${glass} ${s.pane}`}>
          <Empty title="This session didn't open" line={got.error}>
            <button type="button" className={kit.go} onClick={again}>
              Try again
            </button>
          </Empty>
        </section>
      </div>
    );
  return <Teach view={got.view} bookingId={real ? bookingId : null} back={back} onGo={onGo} />;
}

/** "42 min left", from ten minutes before a session to its end. */
function Left({ start, end }: { start: string; end: string }) {
  const now = useClock();
  const from = Date.parse(start);
  const to = Date.parse(end);
  if (now < from - DOOR_MS || now > to) return null;
  return (
    <span className={s.leftNow} role="timer">
      {now < from
        ? `Starts in ${Math.ceil((from - now) / 60_000)} min`
        : `${Math.ceil((to - now) / 60_000)} min left`}
    </span>
  );
}

function Teach({
  view,
  bookingId,
  back,
  onGo,
}: {
  view: StudentView;
  bookingId: string | null;
  back: { label: string; go: () => void };
  onGo: Go;
}) {
  const data = useTutor();
  const [plan, save, planError] = usePlan(view.plan, { studentClerkId: view.clerkId });
  /** Flags answered on this page. */
  const [answered, setAnswered] = useState<string[]>([]);
  const [flagError, setFlagError] = useState<string | null>(null);
  const [shown, setShown] = useState<ReadonlySet<string>>(new Set());
  const asked = useMemo(
    (): Question[] =>
      fromReal(view.student.sittings ?? [], buildSkills(view.skills))
        .flatMap((x) => x.asked)
        .map((q) => ({ ...q, skill: q.found.skill.name })),
    [view]
  );
  const flags = useMemo(() => {
    // the flagged questions, drawn as the rest are: one made-up sitting of their own
    const [sitting] = fromReal(
      [
        {
          id: "flagged",
          day: view.student.days,
          mode: "skill",
          name: "Flagged",
          at: 0,
          asked: view.flagged.flatMap((f) => (f.question ? [f.question] : [])),
        },
      ],
      buildSkills(view.skills)
    );
    return view.flagged
      .filter((f) => !answered.includes(f.flag.id))
      .map(({ flag, question }) => {
        const q = question && sitting?.asked.find((x) => x.id === question.id);
        return { flag, q: q ? { ...q, skill: q.found.skill.name } : null };
      });
  }, [view, answered]);
  const steps = stepsOf({ asked, plan, flags, queue: view.brief.queue });
  // opened to go through questions with some flagged, it opens on those; else on what is not covered
  const [stepId, setStepId] = useState(() => {
    const flagged = steps.find((x) => x.kind === "flagged");
    return (
      (!bookingId ? flagged : undefined) ??
      steps.find((x) => !x.covered && x.questions.length > 0) ??
      steps[0]
    )?.id;
  });
  const [at, setAt] = useState(0);

  const stepAt = Math.max(
    0,
    steps.findIndex((x) => x.id === stepId)
  );
  const step: Step<Question> | undefined = steps[stepAt];
  const number = Math.min(at, Math.max(0, (step?.questions.length ?? 1) - 1));
  const q = step?.questions[number];
  const open = !!q && shown.has(q.id);
  const flag = step?.flags.find((f) => f.question === q?.id)?.flag;
  /** Flags on questions no longer in the bank. */
  const lost = step?.flags.filter((f) => f.question === null) ?? [];
  const session = data.sessions.find((x) => x.id === bookingId);

  const goTo = (id: string, question = 0) => {
    setStepId(id);
    setAt(question);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const cover = (i: number | undefined, covered: boolean) => {
    if (i !== undefined && !data.readOnly && plan[i]?.covered !== covered)
      save(plan.map((p, k) => (k === i ? { ...p, covered } : p)));
  };
  const end = () =>
    bookingId
      ? onGo({ page: "chat", view: "statuses", status: bookingId, reviewed: shown.size })
      : back.go();
  const answer = async (id: string) => {
    setFlagError(null);
    const r = await actionAnswerFlag({ flagId: id }).catch(() => null);
    if (!r?.ok) return setFlagError(r?.error ?? "That didn't save. Try again.");
    setAnswered((was) => [...was, id]);
    setAt(0);
    markDone({ id: `flag ${id}`, kind: "flag", name: `${view.first}'s flagged question` });
  };

  const more = !!step && number < step.questions.length - 1;
  const following = steps[stepAt + 1];
  const main =
    q && !open
      ? { name: "Show answer", go: () => setShown((was) => new Set(was).add(q.id)) }
      : more
        ? { name: "Next question", go: () => goTo(step.id, number + 1) }
        : following
          ? {
              name: following.kind === "skill" ? "Next skill" : `Next: ${following.title}`,
              go: () => {
                cover(step?.at, true);
                goTo(following.id);
              },
            }
          : {
              name: bookingId ? "End session" : "Done",
              go: () => {
                cover(step?.at, true);
                end();
              },
            };

  return (
    <div className={t.page}>
      <Head title={bookingId ? "Session" : "Questions"} back={back}>
        {session && <Left start={session.start} end={session.end} />}
        {bookingId && <StartZoom bookingId={bookingId} quiet />}
        {main.go !== end && main.name !== "End session" && main.name !== "Done" && (
          <button type="button" className={kit.quiet} onClick={end}>
            {bookingId ? "End session" : "Done"}
          </button>
        )}
      </Head>
      {!step ? (
        <section className={`${glass} ${s.pane}`}>
          <Empty
            title="Nothing to go through yet"
            line={`What ${view.first} misses in practice lines up here, flagged questions too.`}
          />
        </section>
      ) : (
        <div className={s.session}>
          <nav className={`${glass} ${s.steps}`} aria-label="This session">
            <ol>
              {steps.map((x) => (
                <li key={x.id}>
                  <button
                    type="button"
                    aria-current={x.id === step.id ? "step" : undefined}
                    data-kind={
                      x.kind !== "skill"
                        ? "other"
                        : x.questions[0]?.found.section === "Math"
                          ? "math"
                          : "rw"
                    }
                    onClick={() => goTo(x.id)}
                  >
                    <i aria-hidden="true">
                      {x.covered ? (
                        <svg viewBox="0 0 24 24" width="18" height="18">
                          <path d="M5.500 12.500l4.500 4.500 8.500-10" />
                        </svg>
                      ) : x.at !== undefined ? (
                        x.at + 1
                      ) : x.kind === "flagged" ? (
                        <svg viewBox="0 0 24 24" width="18" height="18">
                          <path d="M7 20V4.500c4-2 6.500 2 11 0V13c-4.500 2-7-2-11 0" />
                        </svg>
                      ) : (
                        <svg viewBox="0 0 24 24" width="18" height="18">
                          <path d="M7 7l10 10M17 7L7 17" />
                        </svg>
                      )}
                    </i>
                    <span>
                      <b>{x.title}</b>
                      <small>
                        {x.covered
                          ? "Covered"
                          : x.kind === "flagged"
                            ? `${x.flags.length} to answer`
                            : x.questions.length === 0
                              ? "No recent misses"
                              : `${x.questions.length} ${x.questions.length === 1 ? "question" : "questions"}`}
                      </small>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
            {planError && (
              <p className={s.problem} role="alert">
                {planError}
              </p>
            )}
          </nav>

          <section className={`${glass} ${mlog.mistakes} ${s.pane}`} aria-label={step.title}>
            <header>
              <div>
                <h2>{step.title}</h2>
                {q && (
                  <p>
                    Question {number + 1} of {step.questions.length}
                  </p>
                )}
              </div>
              {step.questions.length > 1 && (
                <div className={s.around}>
                  <button
                    type="button"
                    aria-label="Question before"
                    disabled={number === 0}
                    onClick={() => goTo(step.id, number - 1)}
                  >
                    <Chev />
                  </button>
                  <button
                    type="button"
                    aria-label="Question after"
                    disabled={!more}
                    onClick={() => goTo(step.id, number + 1)}
                  >
                    <Chev />
                  </button>
                </div>
              )}
            </header>
            {flag && (
              <div className={s.flag}>
                <p>
                  <b>{view.first} asked</b> {flag.note || "for help with this one."}
                </p>
                {!data.readOnly && (
                  <button type="button" className={kit.quiet} onClick={() => void answer(flag.id)}>
                    Answered
                  </button>
                )}
              </div>
            )}
            {q ? (
              <div key={q.id} className={`figure-glass ${mlog.sheet} ${s.words}`}>
                <TeachQuestion q={q} first={view.first} shown={open} />
              </div>
            ) : step.kind === "skill" ? (
              <Empty
                title="No recent misses"
                line={`${view.first} hasn't missed this in two months of practice. Teach it from your own examples.`}
              />
            ) : null}
            {lost.map(({ flag: f }) => (
              <div key={f.id} className={s.flag}>
                <p>
                  <b>{view.first} asked</b> {f.note || "about a question that is no longer here."}
                </p>
                {!data.readOnly && (
                  <button type="button" className={kit.quiet} onClick={() => void answer(f.id)}>
                    Answered
                  </button>
                )}
              </div>
            ))}
            {flagError && (
              <p className={s.problem} role="alert">
                {flagError}
              </p>
            )}
            <footer>
              <button type="button" className={kit.go} onClick={main.go}>
                {main.name}
              </button>
              {step.kind === "skill" && !data.readOnly && (
                <button
                  type="button"
                  className={kit.quiet}
                  aria-pressed={step.covered}
                  onClick={() => cover(step.at, !step.covered)}
                >
                  {step.covered ? "Not covered yet" : "Mark covered"}
                </button>
              )}
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
