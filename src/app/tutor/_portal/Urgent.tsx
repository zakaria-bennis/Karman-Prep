"use client";

// Most urgent, on Today: at most five lines, the most pressing first, however many students there are
// (src/lib/tutor-portal/urgent.ts). A line for many opens them under it, or their own page; Show all lists
// every one. Only the first has the bright button. Students who are slipping stand on one line at the foot.
import { useState } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { PAUSE_WHY } from "@/lib/chat/standing-words";
import { KEEP_PRO, proUntilNote, satDay } from "@/lib/plans/keep-pro-words";
import { names } from "@/lib/tutor-portal/findings";
import { SLIP_WORDS } from "@/lib/tutor-portal/rules";
import type { Task } from "@/lib/tutor-portal/tasks";
import type { RosterStudent } from "@/lib/tutor-portal/types";
import { SHOWN, linesOf, someOf, type Kind } from "@/lib/tutor-portal/urgent";
import { Chev } from "./Bits";
import { TaskIcon } from "./TaskIcon";
import { Face, ago, dayIn } from "./tutorData";
import s from "./today.module.css";

/** What a task is called on its row */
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
    case "parent":
      return {
        name: `${task.family.parent} wrote`,
        line: `${task.family.student}'s parent, ${dayIn(task.family.waitingSince!, now)}`,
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
  status: "Review",
  paused: "Open",
  warned: "Got it",
  parent: "Reply",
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
  const word = task.kind === "fix" ? task.of.fix!.label : DO[task.kind];
  return (
    <li data-in>
      <div ref={hold} className={s.task} data-task={task.kind} data-two={onChange ? "" : undefined}>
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

const who = (x: Task): string =>
  x.kind === "parent"
    ? x.family.parent
    : "student" in x
      ? x.student.first
      : "session" in x
        ? x.session.who.split(" ")[0]
        : "who" in x
          ? x.who.split(" ")[0]
          : "";
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A line that stands for many. `behind`: students with no homework who are not offered any yet. */
function groupWords(kind: Kind, tasks: Task[], behind: number): { name: string; line: string } {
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
    case "homework": {
      const classes = tasks.filter((x) => x.kind === "homework" && "cohortId" in x.to).length;
      const students = tasks.length - classes + behind;
      return {
        name: `Homework for ${[
          students > 0 && count(students, "student"),
          classes > 0 && count(classes, "class", "classes"),
        ]
          .filter(Boolean)
          .join(" and ")}`,
        line: "Chosen, ready to check",
      };
    }
  }
}
const GROUP_DO: Record<Kind, string> = {
  status: "Review",
  parent: "Open",
  chat: "Open",
  flag: "Open",
  homework: "Check",
};

export interface Doing {
  now: number;
  busy: string | null;
  problem: { id: string; text: string } | null;
  onDo: (task: Task) => void;
  onChange?: (task: Extract<Task, { kind: "homework" }>) => void;
  hold: (id: string, el: HTMLDivElement | null) => void;
}

export function Urgent({
  tasks,
  behind,
  bright,
  onPage,
  ...doing
}: Doing & {
  tasks: Task[];
  behind: number;
  /** The first line has the bright button. */
  bright: boolean;
  /** Opens the page that lists every one of these, where there is one. */
  onPage: (kind: Kind, tasks: Task[]) => void;
}) {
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
      onChange={
        task.kind === "homework" && doing.onChange ? () => doing.onChange!(task) : undefined
      }
      hold={(el) => doing.hold(task.id, el)}
    />
  );
  const more = behind > 0 && (
    <p className={s.more}>
      {behind} more {behind === 1 ? "student has" : "students have"} no homework
    </p>
  );
  return (
    <>
      <ul className={s.list}>
        {all && folded
          ? tasks.map((task, i) => row(task, bright && i === 0))
          : shown.map((l, i) => {
              if (l.task) return row(l.task, bright && i === 0);
              const { name, line } = groupWords(l.group, l.tasks, behind);
              const here = l.group === "flag" || l.group === "homework";
              const on = here && open === l.group;
              const word = on ? "Close" : GROUP_DO[l.group];
              return (
                <li key={l.id} data-in>
                  <div className={s.task} data-task={l.group}>
                    <TaskIcon kind={l.group} />
                    <span>
                      <b>{name}</b>
                      <small>{line}</small>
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
                      {l.group === "homework" && more}
                    </div>
                  )}
                </li>
              );
            })}
      </ul>
      {all && folded && tasks.some((x) => x.kind === "homework") && more}
      {folded && (
        <button
          type="button"
          className={s.showAll}
          aria-expanded={all}
          onClick={() => {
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
          <small>
            {of.length === 1 ? SLIP_WORDS[of[0].slip!] : someOf(of.map((x) => x.first))}
          </small>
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
                    {SLIP_WORDS[st.slip!]}. Last practice{" "}
                    {st.lastActive ? ago(st.lastActive, now).toLowerCase() : "not yet"}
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
