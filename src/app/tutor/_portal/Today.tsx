"use client";

// Today, a tutor's home (design A of 2026-12-30, chosen by the founder).
//   The banner     the next session on the painted place its student sees for it, and the skills to teach
//                  (NextBanner.tsx). From ten minutes before, Join is on it too.
//   Sessions       at the left: today's, each with Join at its right (TodaySessions.tsx)
//   Most urgent    at the right: at most five lines, the most pressing first (Urgent.tsx,
//                  src/lib/tutor-portal/tasks.ts), and students who are slipping
// On a phone, Most urgent stands above Sessions.
import { useEffect, useMemo, useRef, useState } from "react";
import { finish, useClock } from "@/app/dashboard/student/_portal/homeworkMotion";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import kit from "@/components/portal-kit/kit.module.css";
import { glass } from "@/components/portal-kit/kit";
import { homeworkFrom } from "@/lib/tutor-portal/findings";
import { offersFor, tasksOf, type Task } from "@/lib/tutor-portal/tasks";
import type { TutorSession } from "@/lib/tutor-portal/types";
import { actionAssign, actionAssignClass } from "./actions";
import Assign from "./Assign";
import { AttendSheet, type AttendClass } from "./AttendSheet";
import { Empty, Head } from "./Bits";
import { markDone, useDoneToday } from "./doneToday";
import type { Go } from "./go";
import { Join } from "./Join";
import { NextBanner, type Lesson } from "./NextBanner";
import { actionSeeWarning } from "./pause-actions";
import { actionKeepPro } from "./teach-actions";
import { TodaySessions, sessionsShown } from "./TodaySessions";
import { Slipping, Urgent } from "./Urgent";
import { DOOR_MS, useStudentById, useTutor } from "./tutorData";
import { useConnections } from "./useConnections";
import { useFindings } from "./useFindings";
import s from "./today.module.css";
import t from "./tutor.module.css";

/** The session is the main thing this long before it. */
const SOON_MS = 2 * 3_600_000;
/** The most students read at once (/api/tutor/findings). */
const READ_MAX = 12;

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
  const shown = useMemo(() => sessionsShown(data.sessions, minute), [data.sessions, minute]);
  const readStudents = useMemo(() => {
    const meets = shown.flatMap((x) => find(x.studentId)?.clerkId ?? []);
    const ids = [
      ...(nextStudent ? [nextStudent.clerkId] : []),
      ...offers.students.map((x) => x.clerkId),
      ...meets,
    ];
    return [...new Set(ids)].slice(0, READ_MAX);
  }, [nextStudent, offers, shown, find]);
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
  useEffect(() => {
    if (change) window.scrollTo({ top: 0 });
  }, [change]);

  if (!mounted)
    return (
      <div className={t.page}>
        <Head title="Today" />
        {/* the days are the tutor's own, so the words wait for their clock; the glass does not */}
        <div className={s.today} aria-busy="true">
          <section className={`${glass} ${s.blank}`} />
          <section className={`${glass} ${s.panel} ${s.urgent}`} />
          <section className={`${glass} ${s.panel} ${s.sessions}`} />
        </div>
      </div>
    );

  /** Its check is drawn and it slips away. */
  const complete = (task: Task) => {
    const then = () => markDone({ id: task.id, kind: task.kind });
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
        markDone({ id: task.id, kind: "chat" });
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
        onChanged={() => markDone({ id: change.id, kind: "homework" })}
      />
    );

  /** What to teach at one, or null while it is read. */
  const teach = (x: TutorSession): Lesson[] | null => {
    const clerk = find(x.studentId)?.clerkId;
    if (x.cohortId && x.cohortId in found.classes) return found.classes[x.cohortId] ?? [];
    if (clerk && clerk in found.students) return found.students[clerk]?.teach ?? [];
    return found.ready || !(x.cohortId || clerk) ? [] : null;
  };
  const untilNext = next ? Date.parse(next.start) - now : Infinity;
  const brief: (() => void) | null = !next
    ? null
    : next.cohortId
      ? () => onGo({ class: next.cohortId! })
      : nextStudent
        ? () => onGo({ student: nextStudent.clerkId })
        : null;
  // one gold button: the session's in its last two hours, before that the first thing waiting
  const soon = untilNext < SOON_MS;
  const door = untilNext < DOOR_MS;

  return (
    <div className={t.page}>
      <Head title="Today" />
      <div className={s.today}>
        <NextBanner
          next={next}
          now={minute}
          lessons={next ? (teach(next)?.slice(0, 3) ?? null) : []}
        >
          {brief && (
            <button
              type="button"
              className={
                door || (tasks.length > 0 && !soon) ? `${kit.quiet} ${s.onPicture}` : kit.go
              }
              onClick={brief}
            >
              {next?.cohortId ? "Open class" : `Open ${nextStudent?.first}'s page`}
            </button>
          )}
          {next && door && <Join of={next} onGo={onGo} gold />}
        </NextBanner>

        <section className={`${glass} ${s.panel} ${s.urgent}`} aria-labelledby="most-urgent">
          <h2 id="most-urgent">Most urgent</h2>
          {tasks.length > 0 ? (
            <Urgent
              tasks={tasks}
              behind={offers.more}
              bright={!soon && !data.readOnly}
              now={minute}
              busy={busy}
              problem={problem}
              onDo={start}
              onChange={data.readOnly ? undefined : setChange}
              onPage={(kind, of) => (kind === "chat" ? onGo({ page: "chat" }) : start(of[0]))}
              hold={(id, el) => {
                if (el) rows.current.set(id, el);
                else rows.current.delete(id);
              }}
            />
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
                own
                  ? "Statuses to send, flagged questions and homework to set show up here."
                  : "Attendance, statuses, messages and homework to set show up here."
              }
            />
          )}
          <Slipping
            of={data.students.filter((x) => x.slip)}
            now={minute}
            onOpen={(student) => onGo({ student })}
          />
        </section>

        <section className={`${glass} ${s.panel} ${s.sessions}`} aria-labelledby="sessions">
          <h2 id="sessions">Sessions</h2>
          <TodaySessions
            shown={shown}
            now={minute}
            onGo={onGo}
            skillOf={(x) => teach(x)?.[0]?.name}
          />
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
