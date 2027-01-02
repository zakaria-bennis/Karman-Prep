"use client";

// Session mode, to teach from and to share on screen. The student's mistakes run down the left by domain; a
// domain opens to its skills, each with every place it was missed (src/lib/tutor-portal/steps.ts), what
// they flagged first. The question is at the right as the quiz draws it (TeachQuestion.tsx) with its answer
// hidden and the quiz's tools at the top right (TeachTools.tsx), over a bar like the quiz's: Back, where they are, and one button that carries the whole session:
// Show answer, Next mistake, End session. A planned skill is marked covered once its last mistake is done.
// Ending opens the session's status in Chat's Statuses; with time left it asks first, and Today goes on to the next.
// One that has not begun is only looked at: Done leaves it, and nothing is ended or written. So is one that was ended,
// which says so, until Start on Zoom opens it again.
//   ?student=<clerk id>&session=<booking id>   a Private session
//   ?student=<clerk id>&session=review          the same questions with no booking
import { useEffect, useMemo, useState } from "react";
import { fromReal, isWhole, type Asked } from "@/app/dashboard/student/_portal/mistakeLogData";
import { useClock } from "@/app/dashboard/student/_portal/homeworkMotion";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { buildSkills } from "@/app/dashboard/student/_portal/skills72";
import { glass } from "@/components/portal-kit/kit";
import kit from "@/components/portal-kit/kit.module.css";
import { LoadingLogo } from "@/components/shared/LoadingLogo";
import { begun } from "@/lib/attendance/rules";
import { toTeach } from "@/lib/tutor-portal/brief";
import { mistakesOf } from "@/lib/tutor-portal/steps";
import type { StudentView } from "@/lib/tutor-portal/types";
import { actionAnswerFlag } from "./actions";
import { Chev, Empty, Head, Sheet } from "./Bits";
import { markDone, useDoneToday } from "./doneToday";
import { actionEndSession } from "./ended-actions";
import type { Go } from "./go";
import { PlanOff, planOff } from "./PlanOff";
import { StartZoom } from "./StartZoom";
import { TeachQuestion } from "./TeachQuestion";
import { ToolTray, ToolButtons, useTeachTools } from "./TeachTools";
import { WhereFrom } from "./WhereFrom";
import { DOOR_MS, clock, dayAt, useTutor } from "./tutorData";
import { usePlan } from "./usePlan";
import { useQuietRefresh } from "./useQuietRefresh";
import { useStudentView } from "./useStudentView";
import s from "./session.module.css";
import t from "./tutor.module.css";
import { glide } from "@/lib/painting/motion";

type Question = Asked & { skill: string; domain: string };

export default function SessionMode({
  clerkId,
  bookingId,
  onGo,
}: {
  clerkId: string;
  bookingId: string;
  onGo: Go;
}) {
  const data = useTutor();
  const [got, again] = useStudentView(clerkId, true);
  const real = bookingId !== "review";
  const title = real ? "Session" : "Mistakes";
  const back = {
    label: got.state === "ready" ? got.view.first : "Student",
    go: () => onGo({ student: clerkId }),
  };
  if (got.state === "loading")
    return (
      <div className={t.page}>
        <Head title={title} back={back} />
        <LoadingLogo />
      </div>
    );
  if (got.state === "error")
    return (
      <div className={t.page}>
        <Head title={title} back={back} />
        <section className={`${glass} ${s.pane}`}>
          {planOff(data) ? (
            <PlanOff onGo={onGo} />
          ) : (
            <Empty title="This session didn't open" line={got.error}>
              <button type="button" className={kit.go} onClick={again}>
                Try again
              </button>
            </Empty>
          )}
        </section>
      </div>
    );
  return <Teach view={got.view} bookingId={real ? bookingId : null} back={back} onGo={onGo} />;
}

function Tick() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M5.500 12.500l4.500 4.500 8.500-10" />
    </svg>
  );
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

/** Whether the session has begun, so that there is one to end. A page opened before then turns as it does. */
function useBegun(start: string | undefined): boolean {
  const [now, setNow] = useState(Date.now);
  const on = !!start && begun(start, now);
  useEffect(() => {
    if (!start || on) return;
    const wait = Date.parse(start) - DOOR_MS - Date.now();
    // a timer holds no more than weeks: a day at most, then it looks again
    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.min(Math.max(wait, 0), 86_400_000)
    );
    return () => window.clearTimeout(timer);
  }, [start, on, now]);
  return on;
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
      fromReal([...(view.student.sittings ?? []), ...view.examMisses], buildSkills(view.skills))
        .flatMap((x) => x.asked.filter(isWhole))
        .map((q) => ({ ...q, skill: q.found.skill.name, domain: q.found.domain })),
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
      .map(({ flag, from, question }) => {
        const q = question && sitting?.asked.filter(isWhole).find((x) => x.id === question.id);
        return {
          flag,
          q: q ? { ...q, ...from, skill: q.found.skill.name, domain: q.found.domain } : null,
        };
      });
  }, [view, answered]);
  const groups = mistakesOf({
    asked,
    plan,
    flags,
    queue: [
      ...view.brief.queue,
      ...(view.examMisses[0]?.asked ?? []).map((q) => q.id), // the last exam's
    ],
  });
  /** Every mistake, in the list's own order. */
  const all = groups.flatMap((g) => g.questions.map((q) => ({ q, group: g })));
  // opened to go through questions with some flagged, it opens on those; else on what is not covered yet
  const [at, setAt] = useState<string | null>(() => {
    const covered = new Set(plan.filter((p) => p.covered).map((p) => p.skill));
    const first = bookingId
      ? all.find((x) => x.group.id !== "flagged" && !covered.has(x.q.skill))
      : (all.find((x) => x.group.id === "flagged") ?? all.find((x) => !covered.has(x.q.skill)));
    return (first ?? all[0])?.q.id ?? null;
  });
  const place = Math.max(
    0,
    all.findIndex((x) => x.q.id === at)
  );
  const here = all[place];
  const q = here?.q;
  const [opened, setOpened] = useState<string | undefined>(() => here?.group.id);
  const open = !!q && shown.has(q.id);
  const tools = useTeachTools(q, `tutor:${view.clerkId}:${bookingId ?? "review"}`, open);
  const wide = tools.layout === "wide";
  const [list, setList] = useState<HTMLElement | null>(null);
  const flagged = groups.find((g) => g.id === "flagged");
  const flag = flagged?.flags.find((f) => f.question === q?.id)?.flag;
  /** Flags on questions no longer in the bank. */
  const lost = flagged?.flags.filter((f) => f.question === null) ?? [];
  const session = data.sessions.find((x) => x.id === bookingId);
  const begunNow = useBegun(session?.start);
  const booked = session ? Date.parse(session.start) + session.minutes * 60_000 : 0;
  /** Its tutor ended it: read with the page, or ended here since. */
  const cut = !!session && Date.parse(session.end) < Math.min(booked, Date.now());
  const done = useDoneToday().some((d) => d.id === `ended ${bookingId}`);
  const over = begunNow && (cut || done);
  const on = begunNow && !over;
  /** The time it was booked for is not past: it can be opened again. */
  const again = booked > Date.now();

  const goTo = (to: { q: Question; group: { id: string } }) => {
    setAt(to.q.id);
    setOpened(to.group.id);
    window.scrollTo({ top: 0, behavior: glide() });
  };
  const next = all[place + 1];
  /** Its planned skill is covered once there is no mistake on it left to go through. */
  const leave = () => {
    const i = q && next?.q.skill !== q.skill ? plan.findIndex((p) => p.skill === q.skill) : -1;
    if (i >= 0 && !data.readOnly && !plan[i].covered)
      save(plan.map((p, k) => (k === i ? { ...p, covered: true } : p)));
  };
  /** Asked to end with this long left (ms), or before it began. */
  const [early, setEarly] = useState<{ left: number; begun: boolean } | null>(null);
  const [ending, setEnding] = useState(false);
  const [unended, setUnended] = useState<string | null>(null);
  const refresh = useQuietRefresh();
  const ended = () => {
    if (!bookingId) return;
    markDone({ id: `ended ${bookingId}`, kind: "ended" });
    onGo({ page: "chat", view: "statuses", status: bookingId, reviewed: shown.size });
  };
  /** Ended for the student and the parents too, before its time: it is not over here until it is there. */
  const endNow = async () => {
    if (!bookingId || data.readOnly) return ended();
    setEnding(true);
    setUnended(null);
    const r = await actionEndSession({ bookingId }).catch(() => null);
    setEnding(false);
    if (!r?.ok) return setUnended(r?.error ?? "That didn't save. Check the connection.");
    ended();
    refresh();
  };
  const end = () => {
    if (!bookingId || !on) return back.go();
    const now = Date.now();
    const left = session ? Date.parse(session.end) - now : 0;
    if (left <= 0) {
      if (!data.readOnly) void actionEndSession({ bookingId }).catch(() => null);
      return ended();
    }
    setUnended(null);
    setEarly({ left, begun: Date.parse(session!.start) <= now });
  };
  const answer = async (id: string) => {
    setFlagError(null);
    const r = await actionAnswerFlag({ flagId: id }).catch(() => null);
    if (!r?.ok) return setFlagError(r?.error ?? "That didn't save. Try again.");
    setAnswered((was) => [...was, id]);
    setAt(null);
    markDone({ id: `flag ${id}`, kind: "flag" });
  };

  const last = !next;
  /** To teach all the same when nothing was missed. */
  const picked = toTeach(plan).map((p) => p.skill);
  const main =
    q && !open
      ? { name: "Show answer", go: () => setShown((was) => new Set(was).add(q.id)) }
      : {
          name: next ? "Next mistake" : on ? "End session" : "Done",
          go: () => {
            leave();
            if (next) goTo(next);
            else end();
          },
        };

  return (
    <div className={t.page}>
      <Head
        title={
          !bookingId
            ? "Mistakes"
            : session && !begunNow
              ? `Session, ${dayAt(session.start)}`
              : "Session"
        }
        back={back}
      >
        {session && !over && <Left start={session.start} end={session.end} />}
        {bookingId && (!over || again) && (
          <StartZoom bookingId={bookingId} quiet onStart={over ? refresh : undefined} />
        )}
        {wide && <ToolButtons tools={tools} place={list} />}
        {!(last && open) && (
          <button type="button" className={`${kit.quiet} ${t.onSky}`} onClick={end}>
            {on ? "End session" : "Done"}
          </button>
        )}
      </Head>
      {over && (
        <Say>
          {cut ? `This session ended at ${clock(session.end)}.` : "This session has ended."}
          {again && " Start on Zoom opens it again."}
        </Say>
      )}
      {groups.length === 0 ? (
        <section className={`${glass} ${s.pane}`}>
          <Empty
            title={picked.length > 0 ? "No missed questions yet" : "Nothing to go through yet"}
            line={`${picked.length > 0 ? `Next lesson: ${picked.join(" · ")}. ` : ""}What ${view.first} misses in practice lines up here, flagged questions too.`}
          />
        </section>
      ) : (
        <div className={s.session} data-calc={(wide && tools.calcOpen) || undefined}>
          <nav
            ref={setList}
            className={`${glass} ${s.steps}`}
            aria-label={`${view.first}'s mistakes`}
          >
            <h2>
              {view.first}&apos;s mistakes <small>{all.length}</small>
            </h2>
            <ol>
              {groups.map((g) => (
                <li key={g.id}>
                  <button
                    type="button"
                    className={s.domain}
                    aria-expanded={opened === g.id}
                    data-kind={
                      g.id === "flagged"
                        ? "other"
                        : g.questions[0]?.found.section === "Math"
                          ? "math"
                          : "rw"
                    }
                    onClick={() => setOpened(opened === g.id ? undefined : g.id)}
                  >
                    <i aria-hidden="true" />
                    <b>{g.title}</b>
                    <small>{g.questions.length}</small>
                  </button>
                  {opened === g.id && (
                    <ul>
                      {[...new Set(g.questions.map((m) => m.skill))].map((skill) => (
                        <li key={skill}>
                          <h3>{skill}</h3>
                          <ul>
                            {all
                              .filter((x) => x.group === g && x.q.skill === skill)
                              .map((x) => (
                                <li key={x.q.id}>
                                  <button
                                    type="button"
                                    aria-current={x === here ? "true" : undefined}
                                    onClick={() => goTo(x)}
                                  >
                                    <WhereFrom q={x.q} />
                                    {shown.has(x.q.id) && <Tick />}
                                  </button>
                                </li>
                              ))}
                          </ul>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
            {planError && (
              <p className={s.problem} role="alert">
                {planError}
              </p>
            )}
          </nav>

          <div className={s.work} data-tray={(wide && tools.state.pencilOn) || undefined}>
            {wide ? <ToolTray tools={tools} /> : <ToolButtons tools={tools} place={null} />}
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
            {q && (
              <TeachQuestion
                key={q.id}
                q={q}
                tools={tools}
                number={place + 1}
                first={view.first}
                shown={open}
              />
            )}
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
            <div className={s.foot}>
              {!wide && <ToolTray tools={tools} />}
              <footer className={`${glass} ${s.bar}`}>
                <button
                  type="button"
                  className={s.back}
                  disabled={place === 0}
                  onClick={() => goTo(all[place - 1])}
                >
                  <Chev /> Back
                </button>
                <p className={s.where} role="status">
                  {(wide && tools.hint) ||
                    (all.length > 0 && `Mistake ${place + 1} of ${all.length}`)}
                </p>
                <button type="button" className={kit.go} onClick={main.go}>
                  {main.name}
                </button>
              </footer>
            </div>
          </div>
        </div>
      )}
      <Sheet open={early !== null} title="End this session?" asks onClose={() => setEarly(null)}>
        {early && (
          <>
            <p style={{ fontWeight: 500 }}>
              {!early.begun
                ? "It hasn't started yet."
                : `${Math.ceil(early.left / 60_000)} min left.`}
            </p>
            {unended && <Say tone="problem">{unended}</Say>}
            <button
              type="button"
              className={kit.go}
              disabled={ending}
              onClick={() => void endNow()}
            >
              End session
            </button>
            <button type="button" className={kit.quiet} onClick={() => setEarly(null)}>
              Keep going
            </button>
          </>
        )}
      </Sheet>
    </div>
  );
}
