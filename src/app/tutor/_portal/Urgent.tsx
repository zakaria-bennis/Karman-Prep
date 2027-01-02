"use client";

// Most urgent, on Today: at most five lines, the most pressing first, however many students there are
// (src/lib/tutor-portal/urgent.ts). A line for many opens them under it, or their own page; Show all lists
// every one. Only the first has the bright button. Students who are slipping stand on one line at the foot.
import { useState } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { PAUSE_WHY } from "@/lib/chat/standing-words";
import { KEEP_PRO, proUntilNote, satDay } from "@/lib/plans/keep-pro-words";
import { SLIP_WORDS } from "@/lib/tutor-portal/rules";
import type { Task } from "@/lib/tutor-portal/tasks";
import type { RosterStudent } from "@/lib/tutor-portal/types";
import { SHOWN, linesOf, someOf, type Kind } from "@/lib/tutor-portal/urgent";
import { Chev } from "./Bits";
import { toNewRows } from "./keptFocus";
import { TaskIcon } from "./TaskIcon";
import { Face, ago } from "./tutorData";
import { useWhen, type When } from "./useWhen";
import s from "./today.module.css";

/** The rows whose line holds a day, or nothing but one. */
const dated = (task: Task) =>
  ["attend", "owed", "workshop", "status", "parent"].includes(task.kind) ||
  (task.kind === "flag" && !task.flag.note);

/** What a task is called on its row */
function wordsOf(task: Task, when: When, now: number): { name: string; line?: string } {
  const day = (iso: string) => when.dayIn(iso, now);
  switch (task.kind) {
    case "attend":
    case "owed":
      return { name: "Attendance", line: `${task.session.who}, ${day(task.session.start)}` };
    case "workshop":
      return {
        name: "Say your workshop was held",
        line: `${task.session.who}, ${day(task.session.start)}`,
      };
    case "status":
      return {
        name: `Status for ${task.session.who.split(" ")[0]}'s parents`,
        line: `Session ${day(task.session.start)}`,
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
    case "parent":
      return {
        name: `${task.family.parent} wrote`,
        line: `${task.family.student}'s parent, ${day(task.family.waitingSince!)}`,
      };
    case "chat":
      return { name: `${task.student.first} wrote`, line: task.chat.last };
    case "flag":
      return {
        name: `${task.student.first} flagged a question`,
        line: task.flag.note || when.ago(task.flag.at, now),
      };
    case "pro":
      return {
        name: `${task.student.first} moved the SAT to ${satDay(task.ask.date)}`,
        line: proUntilNote(task.ask),
      };
    case "homework":
      return {
        name: `Homework for ${task.students.length} ${task.students.length === 1 ? "student" : "students"}`,
        line: someOf(task.students.map(person)),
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
  owed: "Take",
  workshop: "Open",
  status: "Review",
  paused: "Open",
  warned: "Got it",
  parent: "Reply",
  chat: "Reply",
  flag: "Open",
  pro: KEEP_PRO,
  homework: "Check",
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
  hold,
}: {
  task: Task;
  /** The most pressing one has the bright button. */
  first: boolean;
  busy: boolean;
  problem: string | null;
  now: number;
  onDo: () => void;
  hold: (el: HTMLDivElement | null) => void;
}) {
  const when = useWhen();
  const { name, line } = wordsOf(task, when, now);
  const word = task.kind === "fix" ? task.of.fix!.label : DO[task.kind];
  // a workshop is as a class
  const look = task.kind === "owed" || task.kind === "workshop" ? "attend" : task.kind;
  return (
    <li data-in>
      <div ref={hold} className={s.task} data-task={look}>
        <TaskIcon
          kind={
            task.kind === "setup"
              ? task.what
              : task.kind === "fix"
                ? task.of.service === "zoom"
                  ? "zoom"
                  : "calendar"
                : task.kind === "owed" || task.kind === "workshop"
                  ? "attend"
                  : task.kind
          }
        />
        <span>
          <b>{name}</b>
          {(problem ?? line) && (
            <small
              role={problem ? "alert" : undefined}
              data-wait={(!when.known && dated(task)) || undefined}
            >
              {problem ?? line}
            </small>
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
          <button
            type="button"
            className={first ? kit.go : kit.quiet}
            disabled={busy}
            // several classes, or one student's two sessions, are told apart by their line
            aria-label={`${word}: ${name}${["attend", "owed", "workshop", "status"].includes(task.kind) ? `, ${line}` : ""}`}
            data-now={["pro", "warned"].includes(task.kind) || undefined}
            onClick={onDo}
          >
            {word}
          </button>
        </div>
      </div>
    </li>
  );
}

const person = (x: Pick<RosterStudent, "clerkId" | "first">) => ({ id: x.clerkId, name: x.first });
const who = (x: Task): { id: string; name: string } =>
  x.kind === "parent"
    ? { id: x.family.parentId, name: x.family.parent }
    : "student" in x
      ? person(x.student)
      : x.kind === "status"
        ? { id: x.session.studentId ?? x.session.who, name: x.session.who.split(" ")[0] }
        : { id: "", name: "" };

/** A line that stands for many. */
function groupWords(
  kind: Kind,
  tasks: Task[],
  when: When,
  now: number
): { name: string; line: string } {
  if (kind === "owed") {
    const days = tasks.flatMap((x) =>
      x.kind === "owed" ? { id: x.id, name: when.dayIn(x.session.start, now) } : []
    );
    return { name: `Attendance for ${tasks.length} classes`, line: someOf(days) };
  }
  const people = someOf(tasks.map(who));
  switch (kind) {
    case "status":
      return { name: `${tasks.length} more statuses`, line: people };
    case "parent":
      return { name: `${tasks.length} more parents wrote`, line: people };
    case "chat":
      return { name: `${tasks.length} more students wrote`, line: people };
    case "flag":
      return { name: `${tasks.length} flagged questions`, line: people };
  }
}
const GROUP_DO: Record<Kind, string> = {
  owed: "Open",
  status: "Review",
  parent: "Open",
  chat: "Open",
  flag: "Open",
};

export interface Doing {
  now: number;
  busy: string | null;
  problem: { id: string; text: string } | null;
  onDo: (task: Task) => void;
  hold: (id: string, el: HTMLDivElement | null) => void;
}

export function Urgent({
  tasks,
  bright,
  onPage,
  ...doing
}: Doing & {
  tasks: Task[];
  /** The first line has the bright button. */
  bright: boolean;
  /** Opens the page that lists every one of these, where there is one. */
  onPage: (kind: Kind, tasks: Task[]) => void;
}) {
  const when = useWhen();
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<Kind | null>(null);
  const lines = linesOf(tasks);
  const shown = lines.slice(0, SHOWN);
  const folded = tasks.length > SHOWN;
  const row = (task: Task, first = false) => (
    <Row
      key={task.id}
      task={task}
      first={first}
      busy={doing.busy === task.id}
      problem={doing.problem?.id === task.id ? doing.problem.text : null}
      now={doing.now}
      onDo={() => doing.onDo(task)}
      hold={(el) => doing.hold(task.id, el)}
    />
  );
  return (
    <>
      <ul className={s.list}>
        {all && folded
          ? tasks.map((task, i) => row(task, bright && i === 0))
          : shown.map((l, i) => {
              if (l.task) return row(l.task, bright && i === 0);
              const { name, line } = groupWords(l.group, l.tasks, when, doing.now);
              const here = l.group === "flag" || l.group === "owed";
              const on = here && open === l.group;
              const word = on ? "Close" : GROUP_DO[l.group];
              return (
                <li key={l.id} data-in>
                  <div className={s.task} data-task={l.group === "owed" ? "attend" : l.group}>
                    <TaskIcon kind={l.group === "owed" ? "attend" : l.group} />
                    <span>
                      <b>{name}</b>
                      <small data-wait={(!when.known && l.group === "owed") || undefined}>
                        {line}
                      </small>
                    </span>
                    <div className={s.taskGo}>
                      <button
                        type="button"
                        className={bright && i === 0 && !on ? kit.go : kit.quiet}
                        aria-label={`${word}: ${name}`}
                        aria-expanded={here ? on : undefined}
                        onClick={() =>
                          here ? setOpen(on ? null : l.group) : onPage(l.group, l.tasks)
                        }
                      >
                        {word}
                      </button>
                    </div>
                  </div>
                  {on && (
                    <div className={s.under}>
                      <ul className={s.list}>{l.tasks.map((x) => row(x))}</ul>
                    </div>
                  )}
                </li>
              );
            })}
      </ul>
      {folded && (
        <button
          type="button"
          className={s.showAll}
          aria-expanded={all}
          onClick={(e) => {
            if (!all) toNewRows(e);
            setAll(!all);
            setOpen(null);
          }}
        >
          {all ? "Show fewer" : `Show all ${tasks.length}`}
        </button>
      )}
    </>
  );
}

/** One line for them all; pressing it names each, with why, and each opens their page. */
export function Slipping({
  of,
  now,
  onOpen,
}: {
  of: RosterStudent[];
  now: number;
  onOpen: (clerkId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  if (of.length === 0) return null;
  return (
    <div className={s.slips}>
      <button
        type="button"
        className={s.soon}
        aria-expanded={open}
        data-turns=""
        onClick={() => setOpen(!open)}
      >
        <span>
          <b>{of.length === 1 ? `${of[0].first} is slipping` : `${of.length} students slipping`}</b>
          <small>{of.length === 1 ? SLIP_WORDS[of[0].slip!] : someOf(of.map(person))}</small>
        </span>
        <Chev />
      </button>
      {open && (
        <ul>
          {of.map((st) => (
            <li key={st.id}>
              <button type="button" className={s.soon} onClick={() => onOpen(st.clerkId)}>
                <Face name={st.name} />
                <span>
                  <b>{st.name}</b>
                  <small>
                    {SLIP_WORDS[st.slip!]}.{" "}
                    {st.lastActive
                      ? `Last practice ${ago(st.lastActive, now).toLowerCase()}`
                      : "No practice yet"}
                  </small>
                </span>
                <Chev />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
