"use client";

// Classes' small controls: make a class, place a paid seat, add or take out a student, mark setup.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Confirm, Sheet, Toast, useAction } from "../_portal/client";
import ui from "../_portal/admin.module.css";
import { placeInClass, takeOutOfClass } from "../people/actions";
import { addByEmail, bringBack, createClass, setSetupDone } from "./class-actions";

/** "Sat, Mar 13, 2027" for an official SAT date (a plain date, read at noon so no time zone moves it). */
const satWords = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

export function NewClass({
  tutors,
  satDates,
}: {
  tutors: Array<{ id: string; name: string }>;
  satDates: string[];
}) {
  const router = useRouter();
  const { run, pending, said } = useAction();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [tutorId, setTutorId] = useState(tutors[0]?.id ?? "");
  const [satDate, setSatDate] = useState(satDates[0] ?? "");
  const [seats, setSeats] = useState(6);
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
              () => createClass({ name, tutorId, satDate, seats }),
              (r) => {
                if (r.ok) {
                  setOpen(false);
                  const id = (r as { id?: string }).id;
                  if (id) router.push(`/admin/cohorts/${id}`);
                }
              }
            );
          }}
        >
          <label className={ui.field}>
            <span>Name</span>
            <input
              className={ui.input}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="January cohort 1200 to 1400"
              autoFocus
            />
          </label>
          <label className={ui.field}>
            <span>Tutor</span>
            <select
              className={ui.select}
              value={tutorId}
              onChange={(e) => setTutorId(e.target.value)}
            >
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
              value={satDate}
              onChange={(e) => setSatDate(e.target.value)}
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
              value={seats}
              onChange={(e) => setSeats(Number(e.target.value))}
            />
          </label>
          <button className={ui.btn} data-kind="main" disabled={pending}>
            {pending ? "Making it" : "Make the class"}
          </button>
        </form>
      </Sheet>
      <Toast said={said} />
    </>
  );
}

export function PlaceSeat({
  userId,
  classes,
}: {
  userId: string | null;
  classes: Array<{ id: string; name: string; left: number }>;
}) {
  const { run, pending, said } = useAction();
  const [pick, setPick] = useState(classes[0]?.id ?? "");
  if (!userId) return <span className="kp-quiet">No account yet</span>;
  if (classes.length === 0) return <span>No open class</span>;
  return (
    <span className={ui.actions} onClick={(e) => e.preventDefault()}>
      <select
        className={ui.select}
        style={{ width: "auto", maxWidth: 260, minHeight: 36, padding: "4px 36px 4px 12px" }}
        value={pick}
        onChange={(e) => setPick(e.target.value)}
        aria-label="Class"
      >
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
        disabled={pending}
        onClick={() => run(() => placeInClass({ userId, cohortId: pick }))}
      >
        Place
      </button>
      <Toast said={said} />
    </span>
  );
}

export function AddStudent({ cohortId, full }: { cohortId: string; full: boolean }) {
  const { run, pending, said } = useAction();
  const [email, setEmail] = useState("");
  if (full) return null;
  return (
    <form
      className={ui.actions}
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () => addByEmail({ cohortId, email }),
          (r) => {
            if (r.ok) setEmail("");
          }
        );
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
      <Toast said={said} />
    </form>
  );
}

export function TakeOut({ userId, cohortId }: { userId: string; cohortId: string }) {
  const { run, pending, said } = useAction();
  return (
    <>
      <Confirm
        disabled={pending}
        sure="Take out?"
        onConfirm={() => run(() => takeOutOfClass({ userId, cohortId }))}
      >
        Take out
      </Confirm>
      <Toast said={said} />
    </>
  );
}

export function SetupToggle({ cohortId, done }: { cohortId: string; done: boolean }) {
  const { run, pending, said } = useAction();
  return (
    <>
      <button
        type="button"
        className={ui.btn}
        data-kind="small"
        aria-pressed={done}
        disabled={pending}
        onClick={() => run(() => setSetupDone({ cohortId, done: !done }))}
      >
        {done ? "Set up" : "Mark set up"}
      </button>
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
