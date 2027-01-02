"use client";

// Classes' small controls: make a class, change or close one, place a paid seat, add or take out a student, mark setup.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Confirm, Sheet, Toast, useAction, type Result } from "../_portal/client";
import { useFormDraft } from "../_portal/draft";
import { useSure } from "../_portal/sure";
import ui from "../_portal/admin.module.css";
import wide from "../_portal/wide.module.css";
import phone from "../_portal/phone.module.css";
import { placeInClass, takeOutOfClass } from "../people/actions";
import {
  addByEmail,
  bringBack,
  closeClass,
  createClass,
  saveClass,
  setSetupDone,
} from "./class-actions";
import { placing, takingOut } from "./placing";

/** "Sat, Mar 13, 2027" for an official SAT date (a plain date, read at noon so no time zone moves it). */
const satWords = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

type ClassValues = { name: string; tutorId: string; satDate: string; seats: number };
type Choices = { tutors: Array<{ id: string; name: string }>; satDates: string[] };

function ClassFields({
  v,
  set,
  tutors,
  satDates,
  tutorName,
}: Choices & {
  v: ClassValues;
  set: (part: Partial<ClassValues>) => void;
  /** Who teaches it now, for one who is no longer offered. */
  tutorName?: string | null;
}) {
  return (
    <>
      <label className={ui.field}>
        <span>Name</span>
        <input
          className={ui.input}
          value={v.name}
          onChange={(e) => set({ name: e.target.value })}
          placeholder="Cohort 1200 to 1400"
        />
      </label>
      <label className={ui.field}>
        <span>Tutor</span>
        <select
          className={ui.select}
          value={v.tutorId}
          onChange={(e) => set({ tutorId: e.target.value })}
          required
        >
          {!v.tutorId && (
            <option value="" disabled>
              Pick a tutor
            </option>
          )}
          {/* one who is no longer offered: without this the field showed the first tutor of the list as theirs */}
          {v.tutorId && !tutors.some((t) => t.id === v.tutorId) && (
            <option value={v.tutorId}>{tutorName ?? "Its tutor"}, no longer a tutor</option>
          )}
          {tutors.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <label className={ui.field}>
        <span>SAT date</span>
        <select
          className={ui.select}
          value={v.satDate}
          onChange={(e) => set({ satDate: e.target.value })}
          disabled={satDates.length === 0}
        >
          {satDates.length === 0 && <option value="">No SAT dates ahead yet</option>}
          {satDates.map((d) => (
            <option key={d} value={d}>
              {satWords(d)}
            </option>
          ))}
        </select>
      </label>
      <label className={ui.field}>
        <span>Seats</span>
        <input
          className={ui.input}
          type="number"
          min={1}
          max={6}
          value={v.seats}
          onChange={(e) => set({ seats: Number(e.target.value) })}
        />
      </label>
    </>
  );
}

export function NewClass({
  tutors,
  satDates,
  sat,
}: Choices & {
  /** Opens the form at once, on this SAT. */
  sat?: string;
}) {
  const router = useRouter();
  const { run, pending, said } = useAction();
  const [open, setOpen] = useState(!!sat);
  const [problem, setProblem] = useState<string | null>(null);
  const {
    form: v,
    put,
    reset,
  } = useFormDraft<ClassValues>("class", {
    name: "",
    tutorId: "",
    satDate: sat ?? satDates[0] ?? "",
    seats: 6,
  });
  return (
    <>
      <button type="button" className={ui.btn} data-kind="main" onClick={() => setOpen(true)}>
        New class
      </button>
      <Sheet open={open} close={() => setOpen(false)} title="New class">
        <form
          className={ui.stack}
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => createClass(v),
              (r) => {
                setProblem(r.ok ? null : r.error);
                if (r.ok) {
                  reset();
                  setOpen(false);
                  const id = (r as { id?: string }).id;
                  if (id) router.push(`/admin/cohorts/${id}`);
                }
              }
            );
          }}
        >
          <ClassFields v={v} set={put} tutors={tutors} satDates={satDates} />
          <small className={ui.note}>The tutor is emailed about it.</small>
          {/* said here: the toast is behind this window */}
          {problem && <p role="alert">{problem}</p>}
          <button className={ui.btn} data-kind="main" disabled={pending}>
            {pending ? "Making it" : "Make the class"}
          </button>
        </form>
      </Sheet>
      {!open && <Toast said={said} />}
    </>
  );
}

/** What closing it does to its students (closeClass), read before he presses. */
const closing = (students: number, ended: boolean) => {
  const many = students === 1 ? "1 student" : `${students} students`;
  if (ended)
    return students === 0
      ? "Closing takes it off the list."
      : `Closing takes it off the list. Its ${many} ${students === 1 ? "stays" : "stay"} in its history.`;
  return students === 0
    ? "Nobody is in it. Closing calls off the days still to come, and its tutor is emailed about those."
    : `It has ${many}. Place them in another class before you close it.`;
};

/** Change a class, or close it once nobody is in it. */
export function ChangeClass({
  cohortId,
  now,
  tutorName,
  students,
  ended,
  tutors,
  satDates,
}: Choices & {
  cohortId: string;
  now: ClassValues;
  tutorName: string | null;
  /** How many are in it now. */
  students: number;
  ended: boolean;
}) {
  const { run, pending, said } = useAction();
  const { sure, sheet, asking } = useSure();
  const [open, setOpen] = useState(false);
  // the class as it was when the window opened: only what he changed since is sent, so this window never puts back
  // what another one saved
  const [was, setWas] = useState(now);
  const { form: v, put, reset } = useFormDraft(`class:${cohortId}`, was);
  const changed = Object.fromEntries(
    (Object.keys(was) as (keyof ClassValues)[]).flatMap((k) => (v[k] === was[k] ? [] : [[k, v[k]]]))
  );
  const [problem, setProblem] = useState<string | null>(null);
  const done = (r: Result) => {
    setProblem(r.ok ? null : r.error);
    if (r.ok) {
      reset();
      setOpen(false);
    }
  };
  const save = async () => {
    const next = changed.tutorId && tutors.find((t) => t.id === changed.tutorId)?.name;
    if (
      next &&
      !(await sure({
        title: `Give ${was.name} to ${next}?`,
        say: tutors.some((t) => t.id === now.tutorId)
          ? `It leaves ${tutorName ?? "its tutor"}. The class and both tutors are emailed.`
          : `It leaves ${tutorName ?? "its tutor"}, who is no longer a tutor. The class and its new tutor are emailed.`,
        yes: "Give it",
      }))
    )
      return;
    run(() => saveClass({ cohortId, ...changed }), done);
  };
  return (
    <>
      <button
        type="button"
        className={ui.btn}
        data-kind="small"
        onClick={() => {
          setWas(now);
          setProblem(null);
          setOpen(true);
        }}
      >
        Change
      </button>
      <Sheet open={open} close={() => !asking && setOpen(false)} title="Change this class">
        <form
          className={ui.stack}
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <ClassFields v={v} set={put} tutors={tutors} satDates={satDates} tutorName={tutorName} />
          {problem && <p role="alert">{problem}</p>}
          <span className={ui.actions}>
            <button
              className={ui.btn}
              data-kind="main"
              disabled={pending || Object.keys(changed).length === 0}
            >
              {pending ? "Saving" : "Save"}
            </button>
            <Confirm
              kind="danger"
              sure="Close it?"
              disabled={pending}
              onConfirm={() => run(() => closeClass({ cohortId }), done)}
            >
              Close this class
            </Confirm>
          </span>
          <small className={ui.note}>{closing(students, ended)}</small>
        </form>
      </Sheet>
      {sheet}
      {!open && <Toast said={said} />}
    </>
  );
}

export function PlaceSeat({
  userId,
  name,
  classes,
}: {
  userId: string | null;
  name: string;
  classes: Array<{ id: string; name: string; left: number }>;
}) {
  const { run, pending, said } = useAction();
  const { sure, sheet } = useSure();
  const [picked, setPick] = useState("");
  // a class that filled up leaves the list: what is sent is always what the menu shows
  const to = classes.find((c) => c.id === picked);
  if (!userId) return <span className="kp-quiet">No account yet</span>;
  if (classes.length === 0) return <span>No open class</span>;
  return (
    <span className={ui.actions} onClick={(e) => e.preventDefault()}>
      <select
        className={ui.select}
        data-kind="small"
        value={to?.id ?? ""}
        onChange={(e) => setPick(e.target.value)}
        aria-label="Class"
      >
        <option value="" disabled>
          Choose a class
        </option>
        {classes.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name} ({c.left})
          </option>
        ))}
      </select>
      <button
        type="button"
        className={ui.btn}
        data-kind="small"
        disabled={pending || !to}
        onClick={async () => {
          if (!to) return;
          if (await sure(placing(name, to.name)))
            run(() => placeInClass({ userId, cohortId: to.id }));
        }}
      >
        Place
      </button>
      {sheet}
      <Toast said={said} />
    </span>
  );
}

export function AddStudent({
  cohortId,
  name,
  full,
}: {
  cohortId: string;
  /** The class, as the page names it. */
  name: string;
  full: boolean;
}) {
  const { run, pending, said, clear } = useAction();
  const { sure, sheet } = useSure();
  const [email, setEmail] = useState("");
  if (full)
    return (
      <p className={ui.note}>This class is full. Take a student out before you add another.</p>
    );
  /** `told`: the class he was told they leave, empty for none. Nobody is placed before he was asked. */
  const add = (told?: string) =>
    run(
      () => addByEmail({ cohortId, email, told }),
      async (r) => {
        if (r.ok) return setEmail("");
        const { ask } = r as { ask?: { name: string; from: string } };
        if (!ask) return;
        clear();
        if (await sure(placing(ask.name, name, ask.from))) add(ask.from);
      }
    );
  return (
    <form
      className={ui.actions}
      onSubmit={(e) => {
        e.preventDefault();
        add();
      }}
    >
      <input
        className={ui.input}
        style={{ flex: 1, minWidth: 0 }}
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="A student's email"
        aria-label="Add a student by email"
      />
      <button className={ui.btn} data-kind="small" disabled={pending || !email}>
        Add
      </button>
      {sheet}
      <Toast said={said} />
    </form>
  );
}

export function TakeOut({
  userId,
  name,
  cohort,
}: {
  userId: string;
  name: string;
  cohort: { id: string; name: string };
}) {
  const { run, pending, said } = useAction();
  const { sure, sheet } = useSure();
  return (
    <>
      <button
        type="button"
        className={`${ui.btn} ${wide.ends}`}
        data-kind="small"
        disabled={pending}
        onClick={async () => {
          if (await sure(takingOut(name, cohort.name)))
            run(() => takeOutOfClass({ userId, cohortId: cohort.id }));
        }}
      >
        Take out
      </button>
      {sheet}
      <Toast said={said} />
    </>
  );
}

/** Whether the class is ready to start: said in words, and the button beside it says what pressing it does. */
export function SetupToggle({
  cohortId,
  done,
  days,
}: {
  cohortId: string;
  done: boolean;
  /** Class days on the calendar: with none there is nothing set up yet. */
  days: number;
}) {
  const { run, pending, said } = useAction();
  const mark = (to: boolean) => run(() => setSetupDone({ cohortId, done: to }));
  return (
    <>
      <span className={`${ui.note} ${phone.state}`}>
        {done ? "Set up" : days > 0 ? "Not set up yet" : "Not set up: no class days"}
      </span>
      {done ? (
        <Confirm disabled={pending} sure="Mark not set up?" onConfirm={() => mark(false)}>
          Mark as not set up
        </Confirm>
      ) : (
        days > 0 && (
          <button
            type="button"
            className={ui.btn}
            data-kind="small"
            disabled={pending}
            onClick={() => mark(true)}
          >
            Mark as set up
          </button>
        )
      )}
      <Toast said={said} />
    </>
  );
}

export function BringBack({ cohortId }: { cohortId: string }) {
  const { run, pending, said } = useAction();
  return (
    <>
      <button
        type="button"
        className={ui.btn}
        data-kind="small"
        disabled={pending}
        onClick={(e) => (e.preventDefault(), run(() => bringBack({ cohortId })))}
      >
        Bring back
      </button>
      <Toast said={said} />
    </>
  );
}
