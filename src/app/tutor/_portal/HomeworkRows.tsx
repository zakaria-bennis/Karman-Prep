"use client";

// The Homework page's list, its two folders, and one student's homework in a sheet (Homework.tsx). A student with
// more than one assignment shows the first; "+1" opens the rest under it, each with its own due day, score and status.
import { useState } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { onRow, type HomeworkItem, type HomeworkState } from "@/lib/tutor-portal/homework-list";
import type { RosterStudent } from "@/lib/tutor-portal/types";
import { actionCancelHomework } from "./actions";
import { Says, Sheet } from "./Bits";
import { say } from "./keptFocus";
import s from "./homework.module.css";
import t from "./tutor.module.css";

export interface Line {
  student: RosterStudent;
  /** What is chosen first, then what they were given lately. */
  items: HomeworkItem[];
  /** They have no homework now. */
  none: boolean;
  /** Why none is set for one who has none: they are away, paused or finished. */
  off?: string;
  /** What is chosen for them is still being read, or could not be. */
  wait?: "reading" | "unread";
}

const STATE: Record<HomeworkState, string> = {
  ready: "Ready",
  assigned: "Assigned",
  started: "Started",
  done: "Done",
  late: "Late",
  incomplete: "Incomplete",
};
/** "Sat, Jan 2" */
const day = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

const Down = () => (
  <svg className={s.down} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6.5 9.5l5.5 5.5 5.5-5.5" />
  </svg>
);

/** The names over the columns are only seen, so each row says its own. */
const Cells = ({ of }: { of: HomeworkItem }) => (
  <>
    <span className={s.due}>
      <span className="sr-only">Due </span>
      {day(of.dueOn)}
    </span>
    <span className={s.score} data-none={!of.score || undefined}>
      <span className="sr-only">{of.score ? "Score " : "No score"}</span>
      {of.score ?? <span aria-hidden="true">–</span>}
    </span>
    <span className={s.state} data-state={of.state}>
      {STATE[of.state]}
    </span>
  </>
);

function Row({
  line: { student, items, none, off, wait },
  onStudent,
  onChoose,
}: {
  line: Line;
  onStudent: (clerkId: string) => void;
  onChoose?: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const all = onRow(items);
  const ready = items.filter((x) => x.state === "ready");
  // what is chosen stands alone: what they turned in before it is in the sheet and the folders. With nothing
  // chosen, that is said first
  const [first, ...rest] = ready.length ? ready : none ? [undefined, ...all] : all;
  return (
    <li data-open={(open && rest.length > 0) || undefined}>
      <div className={s.row}>
        <button type="button" className={s.name} onClick={() => onStudent(student.clerkId)}>
          {student.name}
        </button>
        <span className={s.work}>
          <span>
            {first
              ? first.title
              : off
                ? off
                : wait === "reading"
                  ? "Choosing"
                  : wait === "unread"
                    ? "Couldn't be chosen"
                    : "No homework yet"}
          </span>
          {rest.length > 0 && (
            <button
              type="button"
              className={s.plus}
              aria-expanded={open}
              aria-label={`${rest.length} more for ${student.first}`}
              onClick={() => setOpen(!open)}
            >
              +{rest.length}
              <Down />
            </button>
          )}
        </span>
        {first ? (
          <Cells of={first} />
        ) : (
          !wait &&
          !off &&
          onChoose && (
            <button
              type="button"
              className={s.choose}
              aria-label={`Choose homework for ${student.name}`}
              onClick={() => onChoose(student.id)}
            >
              Choose
            </button>
          )
        )}
      </div>
      {open &&
        rest.map((x) => (
          <div key={x!.id} className={s.row} data-sub>
            <span className={s.work}>{x!.title}</span>
            <Cells of={x!} />
          </div>
        ))}
    </li>
  );
}

export function Rows({
  lines,
  onStudent,
  onChoose,
}: {
  lines: Line[];
  onStudent: (clerkId: string) => void;
  onChoose?: (id: string) => void;
}) {
  if (!lines.length)
    return (
      <p className={s.nobody} role="status">
        No student by that name
      </p>
    );
  return (
    <>
      <div className={`${s.row} ${s.heads}`} aria-hidden="true">
        <span>Student</span>
        <span>Assignment</span>
        <span>Due</span>
        <span>Score</span>
        <span>Status</span>
      </div>
      <ul>
        {lines.map((l) => (
          <Row key={l.student.id} line={l} onStudent={onStudent} onChoose={onChoose} />
        ))}
      </ul>
    </>
  );
}

/** Every piece in one state, whoever's it is; closed until it is pressed. */
export function Folder({
  state,
  one,
  of,
  onStudent,
}: {
  state: "incomplete" | "late";
  /** What one of them is called. */
  one: string;
  of: { student: RosterStudent; item: HomeworkItem }[];
  onStudent: (clerkId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  if (!of.length) return null;
  return (
    <section className={`${t.glass} ${s.folder}`} data-state={state}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg className={s.paper} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z" />
        </svg>
        <b>
          {of.length} {one}
          {of.length === 1 ? "" : "s"}
        </b>
        <Down />
      </button>
      {open && (
        <ul>
          {of.map(({ student, item }) => (
            <li key={item.id}>
              <button type="button" onClick={() => onStudent(student.clerkId)}>
                <b>{student.name}</b>
                <span>{item.title}</span>
                <small>
                  Due {day(item.dueOn)}
                  <em>{state === "late" ? (item.score ?? "Turned in") : item.progress}</em>
                </small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** One student's homework, where a piece is taken off what is chosen or back from the student. */
export function HomeworkSheet({
  line,
  readOnly,
  onClose,
  onOpen,
  onDrop,
  onChanged,
}: {
  line: Line | undefined;
  readOnly: boolean;
  onClose: () => void;
  onOpen: (clerkId: string) => void;
  onDrop: (clerkId: string, skillId: string) => void;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const remove = async (x: HomeworkItem) => {
    setProblem(null);
    const gone = () => say(`${x.title} removed.`);
    if (x.state === "ready") return (onDrop(line!.student.clerkId, x.id), gone());
    setBusy(x.id);
    const r = await actionCancelHomework({ id: x.id }).catch(() => null);
    setBusy(null);
    if (!r?.ok) return setProblem(r?.error ?? "It wasn't removed. Try again.");
    onChanged();
    gone();
  };
  return (
    <Sheet
      open={!!line}
      title={line?.student.name ?? ""}
      onClose={() => {
        setProblem(null);
        onClose();
      }}
    >
      {line && (
        <>
          <Says>{`Homework for ${line.student.name}`}</Says>
          {line.items.length > 0 ? (
            <ul className={s.sets}>
              {line.items.map((x) => (
                <li key={x.id}>
                  <span>
                    <b>{x.title}</b>
                    <small>
                      Due {day(x.dueOn)},{" "}
                      {x.score
                        ? `${STATE[x.state].toLowerCase()}, ${x.score}`
                        : STATE[x.state].toLowerCase()}
                    </small>
                  </span>
                  {x.mine && !readOnly && (
                    <button
                      type="button"
                      className={kit.quiet}
                      aria-label={`Remove ${x.title}`}
                      disabled={busy === x.id}
                      onClick={() => void remove(x)}
                    >
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p>No homework yet</p>
          )}
          {problem && (
            <p className={t.error} role="alert">
              {problem}
            </p>
          )}
          <button type="button" className={s.every} onClick={() => onOpen(line.student.clerkId)}>
            Open {line.student.first}&rsquo;s page
          </button>
        </>
      )}
    </Sheet>
  );
}
