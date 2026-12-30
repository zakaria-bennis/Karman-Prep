"use client";

// Today, a tutor's home, laid out as the student's Homework is.
//   The banner   the next session, on the painted place its student sees for it, with a clock
//                counting down, the skills to teach, and one button (NextBanner.tsx).
//   The left     a ring that fills as the day's work is done, with what is left inside it, and the
//                sessions coming after the next one.
//   The right    what is waiting, the most pressing first (src/lib/tutor-portal/tasks.ts): attendance
//                to take, statuses to write, messages, flagged questions, an SAT date to keep Pro open
//                for, homework to confirm, and
//                anything still to set up. Only the first has the bright button. Under them, students
//                who are slipping, and at the foot what was finished today.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import hw from "@/app/dashboard/student/_portal/homework.module.css";
import { finish, useClock } from "@/app/dashboard/student/_portal/homeworkMotion";
import { Ticker } from "@/app/dashboard/student/_portal/HomeworkBuddy";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import kit from "@/components/portal-kit/kit.module.css";
import { glass } from "@/components/portal-kit/kit";
import { useStill } from "@/lib/painting/useStill";
import { homeworkFrom, names } from "@/lib/tutor-portal/findings";
import { SLIP_WORDS } from "@/lib/tutor-portal/rules";
import { PAUSE_WHY } from "@/lib/chat/standing-words";
import { KEEP_PRO, proUntilNote, satDay } from "@/lib/plans/keep-pro-words";
import { offersFor, tasksOf, type Task } from "@/lib/tutor-portal/tasks";
import type { TutorSession } from "@/lib/tutor-portal/types";
import { actionAssign, actionAssignClass } from "./actions";
import Assign from "./Assign";
import { AttendSheet, type AttendClass } from "./AttendSheet";
import { Chev, Empty, Head } from "./Bits";
import { markDone, useDoneToday, type DoneTask } from "./doneToday";
import type { Go } from "./go";
import { NextBanner, type Lesson } from "./NextBanner";
import { JoinNext } from "./OwnSession";
import { StartZoom } from "./StartZoom";
import { TaskIcon } from "./TaskIcon";
import { actionSeeWarning } from "./pause-actions";
import { actionKeepPro } from "./teach-actions";
import { DOOR_MS, Face, ago, clock, dayIn, dayWord, useStudentById, useTutor } from "./tutorData";
import { useConnections } from "./useConnections";
import { useFindings } from "./useFindings";
import s from "./today.module.css";
import t from "./tutor.module.css";

const NOBODY: string[] = [];
/** The session is the main thing this long before it. */
const SOON_MS = 2 * 3_600_000;

/** What a task is called on its row, and once it is done. */
function wordsOf(task: Task, now: number): { name: string; line?: string } {
  switch (task.kind) {
    case "attend":
      return { name: "Attendance", line: `${task.session.who}, ${dayIn(task.session.start, now)}` };
    case "status":
      return {
        name: `Status for ${task.session.who.split(" ")[0]}'s parents`,
        line: `Session ${dayIn(task.session.start, now)}`,
      };
    case "paused":
    case "warned":
      return task.mark.kind === "paused"
        ? {
            name: `${task.student.first}'s chats are paused`,
            line: PAUSE_WHY[task.mark.reason],
          }
        : {
            name: `${task.student.first} was warned in chat`,
            line: "A message looked like passing answers.",
          };
    case "chat":
      return { name: `${task.student.first} wrote`, line: task.chat.last };
    case "flag":
      return {
        name: `${task.student.first} flagged a question`,
        line: task.flag.note || ago(task.flag.at, now),
      };
    case "pro":
      return {
        name: `${task.student.first} moved the SAT to ${satDay(task.ask.date)}`,
        line: proUntilNote(task.ask),
      };
    case "homework":
      return {
        name: `Homework for ${task.who}`,
        line: `${names(task.skills.map((k) => k.name))}, due ${dayIn(`${task.dueOn}T12:00:00`, now)}`,
      };
    case "fix":
      return { name: task.of.fix!.says };
    case "setup":
      return task.what === "calendar"
        ? { name: "Connect your calendar", line: "Students book the times open on it." }
        : { name: "Set up payouts", line: "So your pay reaches your bank." };
  }
}

const DO: Record<Task["kind"], string> = {
  attend: "Take",
  status: "Write",
  paused: "Open",
  warned: "Got it",
  chat: "Reply",
  flag: "Open",
  pro: KEEP_PRO,
  homework: "Assign",
  fix: "Fix",
  setup: "Set up",
};

function Row({
  task,
  first,
  busy,
  problem,
  now,
  onDo,
  onChange,
  hold,
}: {
  task: Task;
  /** The most pressing one has the bright button. */
  first: boolean;
  busy: boolean;
  problem: string | null;
  now: number;
  onDo: () => void;
  onChange?: () => void;
  hold: (el: HTMLDivElement | null) => void;
}) {
  const { name, line } = wordsOf(task, now);
  // an outside tutor's status is already written
  const word =
    task.kind === "status" && task.session.kind === "own"
      ? "Review"
      : task.kind === "fix"
        ? task.of.fix!.label
        : DO[task.kind];
  return (
    <li data-in>
      <div
        ref={hold}
        className={`${hw.work} ${s.task}`}
        data-task={task.kind}
        data-two={onChange ? "" : undefined}
      >
        <TaskIcon
          kind={
            task.kind === "setup"
              ? task.what
              : task.kind === "fix"
                ? task.of.service === "zoom"
                  ? "zoom"
                  : "calendar"
                : task.kind
          }
        />
        <span>
          <b>{name}</b>
          {(problem ?? line) && (
            <small role={problem ? "alert" : undefined}>{problem ?? line}</small>
          )}
        </span>
        {task.kind === "status" && task.session.kind !== "own" && (
          <em className={s.left} data-late={task.left < 0 || undefined}>
            {task.left < 0 ? "Late" : `${Math.max(1, Math.round(task.left / 3_600_000))}h left`}
          </em>
        )}
        {task.kind === "chat" && task.chat.count > 1 && (
          <em className={s.left}>{task.chat.count} new</em>
        )}
        <div className={s.taskGo}>
          {onChange && (
            <button type="button" className={kit.quiet} disabled={busy} onClick={onChange}>
              Change
            </button>
          )}
          <button
            type="button"
            className={first ? kit.go : kit.quiet}
            disabled={busy}
            aria-label={`${word}: ${name}`}
            data-now={["homework", "pro", "warned"].includes(task.kind) || undefined}
            onClick={onDo}
          >
            {word}
          </button>
        </div>
      </div>
    </li>
  );
}

/** What was finished today, folded away at the foot, as on the student's Homework. */
function Completed({ done }: { done: DoneTask[] }) {
  const still = useStill();
  const [open, setOpen] = useState(false);
  if (done.length === 0) return null;
  return (
    <>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul
            className={hw.list}
            initial={still ? false : { y: -6, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={still ? undefined : { y: -6, opacity: 0, transition: { duration: 0.16 } }}
            transition={still ? { duration: 0 } : { duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            {done.map((d) => (
              <li key={d.id}>
                <div className={`${hw.work} ${s.task}`} data-task={d.kind} data-state="done">
                  <TaskIcon kind={d.kind === "setup" || d.kind === "fix" ? "calendar" : d.kind} />
                  <span>
                    <b>{d.name}</b>
                  </span>
                  <Tick />
                </div>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
      <div className={hw.done}>
        <button
          type="button"
          className={hw.completed}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          Completed <b>{done.length}</b>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M6.500 14.500L12 9l5.500 5.500" />
          </svg>
        </button>
      </div>
    </>
  );
}

const Tick = () => (
  <svg className={hw.sign} viewBox="0 0 24 24" width="22" height="22" aria-label="Done">
    <path d="M5.500 12.500l4.500 4.500 8.500-10" />
  </svg>
);

/** One of the sessions after the next. */
export function SessionRow({ of, onGo, now }: { of: TutorSession; onGo: Go; now: number }) {
  const find = useStudentById();
  const clerk = find(of.studentId)?.clerkId;
  // a session of a student no longer on the roster has nowhere to go: it reads, but does not press
  const to =
    of.kind === "class" && of.cohortId ? { class: of.cohortId } : clerk ? { student: clerk } : null;
  return (
    <li>
      <button type="button" className={s.soon} disabled={!to} onClick={() => to && onGo(to)}>
        <span>
          <b>{of.who}</b>
          <small>
            {dayWord(of.start, now)}, {clock(of.start)}
          </small>
        </span>
        {to && <Chev />}
      </button>
    </li>
  );
}

const R = 74;
const ROUND = 2 * Math.PI * R;

function Ring({ left, done }: { left: number; done: number }) {
  const all = left + done;
  return (
    <div className={hw.ring}>
      <svg viewBox="0 0 168 168" width="168" height="168" aria-hidden="true">
        <circle cx="84" cy="84" r={R} className={hw.track} />
        <circle
          cx="84"
          cy="84"
          r={R}
          className={hw.fill}
          strokeDasharray={ROUND}
          strokeDashoffset={ROUND * (all === 0 ? 0 : left / all)}
          transform="rotate(-90 84 84)"
        />
      </svg>
      {left === 0 ? (
        <svg className={s.ringTick} viewBox="0 0 48 48" width="72" height="72" aria-hidden="true">
          <path d="M11 25l9 9 17-20" pathLength={1} />
        </svg>
      ) : (
        <b className={s.ringN} key={left}>
          {left}
        </b>
      )}
    </div>
  );
}

export default function Today({ onGo }: { onGo: Go }) {
  const data = useTutor();
  const mounted = useMounted();
  const now = useClock();
  const find = useStudentById();
  const doneList = useDoneToday();
  /** The class whose attendance is being taken. */
  const [attend, setAttend] = useState<AttendClass | null>(null);
  /** The homework being changed before it is set: the Assign screen, with the skills chosen. */
  const [change, setChange] = useState<Extract<Task, { kind: "homework" }> | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<{ id: string; text: string } | null>(null);
  const rows = useRef(new Map<string, HTMLDivElement>());

  const own = data.kind === "affiliate";
  const minute = Math.floor(now / 60_000) * 60_000;
  const next = useMemo(
    () => data.sessions.find((x) => x.status === "scheduled" && Date.parse(x.end) > minute) ?? null,
    [data.sessions, minute]
  );
  const nextStudent = next?.studentId ? find(next.studentId) : undefined;
  /** Students read, with nothing to suggest: the next ones take their place. */
  const [dry, setDry] = useState<readonly string[]>([]);
  const skip = useMemo(
    () =>
      new Set([
        ...dry,
        ...doneList.filter((d) => d.kind === "homework").map((d) => d.id.replace("homework ", "")),
      ]),
    [dry, doneList]
  );
  const offers = useMemo(() => offersFor(data, minute, skip), [data, minute, skip]);
  const readStudents = useMemo(
    () => [
      ...new Set([
        ...(nextStudent ? [nextStudent.clerkId] : NOBODY),
        ...offers.students.map((x) => x.clerkId),
      ]),
    ],
    [nextStudent, offers]
  );
  const readClasses = useMemo(
    () => [
      ...new Set([...(next?.cohortId ? [next.cohortId] : []), ...offers.classes.map((c) => c.id)]),
    ],
    [next, offers]
  );
  const found = useFindings(readStudents, readClasses);
  const none = offers.students
    .filter((x) => {
      const f = found.students[x.clerkId];
      return f !== undefined && (!f || homeworkFrom(f, []).length === 0);
    })
    .map((x) => x.id)
    .join(",");
  useEffect(() => {
    if (none) setDry((was) => [...was, ...none.split(",")]);
  }, [none]);

  const connections = useConnections().all;
  const doneIds = new Set(doneList.map((d) => d.id));
  const tasks = tasksOf(data, minute, found, connections, skip).filter((x) => !doneIds.has(x.id));
  const slipping = data.students.filter((x) => x.slip);
  const coming = data.sessions
    .filter(
      (x) =>
        x !== next &&
        x.status === "scheduled" &&
        Date.parse(x.start) > minute &&
        Date.parse(x.start) < minute + 7 * 86_400_000
    )
    .slice(0, 6);

  useEffect(() => {
    if (change) window.scrollTo({ top: 0 });
  }, [change]);

  if (!mounted)
    return (
      <div className={t.page}>
        <Head title="Today" />
        {/* the days are the tutor's own, so the words wait for their clock; the glass does not */}
        <div className={`${hw.homework} ${s.today}`} aria-busy="true">
          <section className={`${glass} ${s.blank}`} />
          <section className={`${glass} ${hw.side} ${s.glance}`} />
          <section className={`${glass} ${hw.main}`} />
        </div>
      </div>
    );

  /** Its check is drawn and it slips away, then it is in Completed. */
  const complete = (task: Task) => {
    const then = () => markDone({ id: task.id, kind: task.kind, name: wordsOf(task, minute).name });
    const el = rows.current.get(task.id);
    if (el) finish(el, then);
    else then();
  };

  const assign = async (task: Extract<Task, { kind: "homework" }>) => {
    setBusy(task.id);
    setProblem(null);
    const work = { skillIds: task.skills.map((k) => k.id), dueOn: task.dueOn };
    const r = await (
      "cohortId" in task.to
        ? actionAssignClass({ cohortId: task.to.cohortId, ...work })
        : actionAssign({ studentClerkId: task.to.clerkId, ...work })
    ).catch(() => null);
    setBusy(null);
    if (!r?.ok)
      return setProblem({ id: task.id, text: r?.error ?? "That didn't send. Try again." });
    complete(task);
  };

  const keepPro = async (task: Extract<Task, { kind: "pro" }>) => {
    setBusy(task.id);
    setProblem(null);
    const r = await actionKeepPro({
      studentClerkId: task.student.clerkId,
      date: task.ask.date,
    }).catch(() => null);
    setBusy(null);
    if (!r?.ok)
      return setProblem({ id: task.id, text: r?.error ?? "That didn't save. Try again." });
    complete(task);
  };

  const gotIt = async (task: Extract<Task, { kind: "paused" | "warned" }>) => {
    setBusy(task.id);
    setProblem(null);
    const r = await actionSeeWarning({ clerkId: task.student.clerkId, at: task.mark.at }).catch(
      () => null
    );
    setBusy(null);
    if (!r?.ok)
      return setProblem({ id: task.id, text: r?.error ?? "That didn't save. Try again." });
    complete(task);
  };

  const start = (task: Task) => {
    switch (task.kind) {
      case "attend": {
        const k = data.classes.find((c) => c.id === task.session.cohortId);
        return setAttend({
          id: task.session.id,
          start: task.session.start,
          name: task.session.who,
          members: data.students.filter((x) => k?.memberIds.includes(x.id)),
        });
      }
      case "status":
        return onGo(
          task.session.kind === "own"
            ? { page: "statuses", status: task.session.id }
            : { page: "chat", view: "statuses", status: task.session.id }
        );
      case "paused":
        // it stays until the pause ends, on the student's page
        return onGo({ student: task.student.clerkId });
      case "warned":
        return void gotIt(task);
      case "chat":
        // opening the chat reads it
        markDone({ id: task.id, kind: "chat", name: wordsOf(task, minute).name });
        return onGo({ page: "chat", chatWith: task.student.clerkId });
      case "flag":
        return onGo({ student: task.student.clerkId, session: "review" });
      case "pro":
        return void keepPro(task);
      case "homework":
        return void assign(task);
      case "fix": {
        const { href } = task.of.fix!;
        if (data.readOnly) return onGo({ page: "account" });
        // Zoom's own pages beside this one, which asks again when the tutor is back; a sign-in in its place
        if (href.startsWith("http")) return void window.open(href, "_blank", "noopener,noreferrer");
        return window.location.assign(href);
      }
      case "setup":
        return onGo({ page: "account" });
    }
  };

  if (change)
    return (
      <Assign
        title="Assign"
        back={{ label: "Today", go: () => setChange(null) }}
        source={"cohortId" in change.to ? change.to : { clerkIds: [change.to.clerkId] }}
        start={
          "cohortId" in change.to
            ? "all"
            : (data.students.find((x) => "clerkId" in change.to && x.clerkId === change.to.clerkId)
                ?.id ?? "all")
        }
        picked={change.skills.map((k) => k.id)}
        onChanged={() =>
          markDone({ id: change.id, kind: "homework", name: `Homework for ${change.who}` })
        }
      />
    );

  const lessons: Lesson[] | null = !next
    ? []
    : next.cohortId
      ? next.cohortId in found.classes
        ? (found.classes[next.cohortId] ?? []).slice(0, 3)
        : found.ready
          ? []
          : null
      : nextStudent
        ? nextStudent.clerkId in found.students
          ? (found.students[nextStudent.clerkId]?.teach ?? []).slice(0, 3)
          : found.ready
            ? []
            : null
        : [];
  const open = next ? Date.parse(next.start) - now < DOOR_MS : false;
  const brief: (() => void) | null = !next
    ? null
    : next.cohortId
      ? () => onGo({ class: next.cohortId! })
      : nextStudent
        ? () => onGo({ student: nextStudent.clerkId })
        : null;
  // one gold button: the session's in its last two hours, before that the first thing waiting
  const soon = !!next && Date.parse(next.start) - now < SOON_MS;
  const lines =
    tasks.length === 0
      ? ["All done", ...(next ? [`Next: ${next.who.split(" ")[0]}`] : [])]
      : [tasks.length === 1 ? "One thing left" : "Left today"];

  let zoom: ReactNode = null;
  if (next && open)
    zoom =
      next.kind === "private" ? (
        <StartZoom bookingId={next.id} />
      ) : next.kind === "own" ? (
        <JoinNext url={next.joinUrl} onGo={onGo} />
      ) : next.joinUrl ? (
        <a className={kit.go} href={next.joinUrl} target="_blank" rel="noreferrer">
          Start on Zoom
        </a>
      ) : null;

  return (
    <div className={t.page}>
      <Head title="Today" />
      <div className={`${hw.homework} ${s.today}`}>
        <NextBanner next={next} now={now} lessons={lessons}>
          {brief && (
            <button
              type="button"
              className={
                zoom || (tasks.length > 0 && !soon) ? `${kit.quiet} ${s.onPicture}` : kit.go
              }
              onClick={brief}
            >
              {next?.cohortId ? "Open class" : `Open ${nextStudent?.first}'s page`}
            </button>
          )}
          {zoom}
        </NextBanner>

        <section className={`${glass} ${hw.side} ${s.glance}`} aria-label="At a glance">
          <Ring left={tasks.length} done={doneList.length} />
          <Ticker lines={lines} />
          <div className={s.coming}>
            {coming.length > 0 && (
              <>
                <h3>Coming up</h3>
                <ul>
                  {coming.map((x) => (
                    <SessionRow key={x.id} of={x} onGo={onGo} now={minute} />
                  ))}
                </ul>
              </>
            )}
          </div>
          <button
            type="button"
            className={`${kit.quiet} ${s.week}`}
            onClick={() => onGo({ page: "schedule" })}
          >
            Schedule
          </button>
        </section>

        <section className={`${glass} ${hw.main}`} aria-label="Waiting for you">
          <header className={s.waitHead}>
            <h2>
              Waiting for you
              <small>
                {new Date(minute).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
              </small>
            </h2>
          </header>
          <div className={hw.dayBody}>
            {tasks.length > 0 ? (
              <ul className={hw.list}>
                {tasks.map((task, i) => (
                  <Row
                    key={task.id}
                    task={task}
                    first={i === 0 && !soon && !data.readOnly}
                    busy={busy === task.id}
                    problem={problem?.id === task.id ? problem.text : null}
                    now={minute}
                    onDo={() => start(task)}
                    onChange={
                      task.kind === "homework" && !data.readOnly ? () => setChange(task) : undefined
                    }
                    hold={(el) => {
                      if (el) rows.current.set(task.id, el);
                      else rows.current.delete(task.id);
                    }}
                  />
                ))}
              </ul>
            ) : data.students.length === 0 ? (
              <Empty
                title="No students yet"
                line={
                  own
                    ? "Send your code to a student, and what they need shows here."
                    : "Your students and classes appear here once you are matched."
                }
              >
                {own && (
                  <button type="button" className={kit.go} onClick={() => onGo({ page: "code" })}>
                    Share your code
                  </button>
                )}
              </Empty>
            ) : (
              <Empty
                title="Nothing waiting"
                line={
                  next
                    ? `Next is ${next.who}, ${dayIn(next.start, minute)} at ${clock(next.start)}.`
                    : own
                      ? "Statuses to send, flagged questions and homework to set show up here."
                      : "Attendance, statuses, messages and homework to set show up here."
                }
              />
            )}
            {offers.more > 0 && tasks.some((x) => x.kind === "homework") && (
              <p className={s.more}>
                {offers.more} more {offers.more === 1 ? "student has" : "students have"} no homework
              </p>
            )}
            {slipping.length > 0 && (
              <div className={s.slips}>
                <h3>Slipping</h3>
                <ul>
                  {slipping.map((st) => (
                    <li key={st.id}>
                      <button
                        type="button"
                        className={s.soon}
                        onClick={() => onGo({ student: st.clerkId })}
                      >
                        <Face name={st.name} />
                        <span>
                          <b>{st.name}</b>
                          <small>
                            {SLIP_WORDS[st.slip!]}. Last practice{" "}
                            {st.lastActive ? ago(st.lastActive, minute).toLowerCase() : "not yet"}
                          </small>
                        </span>
                        <Chev />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <Completed done={doneList} />
          </div>
        </section>
      </div>
      <AttendSheet
        of={attend}
        readOnly={data.readOnly}
        onClose={() => setAttend(null)}
        onSaved={() => {
          const task = tasks.find((x) => x.kind === "attend" && x.session.id === attend?.id);
          if (task) complete(task);
        }}
      />
    </div>
  );
}
