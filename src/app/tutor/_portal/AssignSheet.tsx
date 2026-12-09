"use client";

// Assign: homework from the student's own weak spots in a few presses. The brief's three skills
// come picked; any of the 72 can be found by name. Up to three skills, one due date. Each lands in
// the student's Homework as a skill set and ticks itself off when they finish it.
import { useEffect, useMemo, useState } from "react";
import { SKILLS72 } from "@/lib/skills/ids72";
import { LEVELS } from "@/components/portal-kit/levels";
import { Seg, Sheet } from "./Bits";
import type { Done } from "./actions";
import { dayWord } from "./tutorData";
import t from "./tutor.module.css";

const MAX = 3;
type When = "next" | "three" | "week";

const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const inDays = (n: number) => isoDay(new Date(Date.now() + n * 86_400_000));

/** Who the work is for: one student (their levels show beside each skill) or a whole class. */
export type AssignFor = {
  first: string;
  /** Lands in "...'s Homework" or "every student's Homework". */
  whose: string;
  skills?: Readonly<Record<string, { level: number }>>;
  next: { at: string } | null;
  submit: (skillIds: string[], dueOn: string) => Promise<Done<number>>;
};

export function AssignSheet({
  open,
  student,
  picked: start,
  onClose,
  onDone,
}: {
  open: boolean;
  student: AssignFor;
  picked: string[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [picked, setPicked] = useState<string[]>(start);
  const [find, setFind] = useState("");
  const [when, setWhen] = useState<When>(student.next ? "next" : "three");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<number | null>(null);
  useEffect(() => {
    if (!open) return;
    setPicked(start.slice(0, MAX));
    setFind("");
    setError(null);
    setSent(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const dueOn = useMemo(() => {
    if (when === "next" && student.next) {
      // due the day of the next session, never before tomorrow
      const day = isoDay(new Date(student.next.at));
      return day > inDays(1) ? day : inDays(1);
    }
    return when === "week" ? inDays(7) : inDays(3);
  }, [when, student.next]);

  const suggested = start.map((id) => SKILLS72.find((s) => s.id === id)).filter((s) => !!s);
  const q = find.trim().toLowerCase();
  const found = q
    ? SKILLS72.filter(
        (s) => s.name.toLowerCase().includes(q) || s.domain.toLowerCase().includes(q)
      ).slice(0, 12)
    : [];
  const flip = (id: string) => {
    if (!picked.includes(id) && picked.length >= MAX) {
      setError(`${MAX} skills at most. Take one off to add this one.`);
      return;
    }
    setError(null);
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };
  // drawn by a plain call, not as its own component: a component made inside render is a new kind
  // on every render, so React replaced each button and keyboard focus was lost after every press
  const pick = ({ id, name, domain }: { id: string; name: string; domain: string }) => {
    const level = student.skills?.[name]?.level;
    const on = picked.includes(id);
    return (
      <button key={id} type="button" className={t.pick} aria-pressed={on} onClick={() => flip(id)}>
        <span className={t.box} aria-hidden="true">
          {on && (
            <svg viewBox="0 0 24 24" width="16" height="16">
              <path
                d="M6 12.5l4 4 8-9"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </span>
        <span className={t.rowText}>
          <b>{name}</b>
          <span>{level === undefined ? domain : `${domain}, ${LEVELS[level]}`}</span>
        </span>
      </button>
    );
  };

  const submit = async () => {
    if (picked.length === 0) {
      setError("Pick at least one skill.");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await student.submit(picked, dueOn);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setSent(res.value);
    onDone();
  };

  return (
    <Sheet
      open={open}
      title={sent ? "Assigned" : `Homework for ${student.first}`}
      onClose={onClose}
    >
      {sent ? (
        <div className={t.done}>
          <b>
            {sent} {sent === 1 ? "skill set" : "skill sets"} in {student.whose} Homework
          </b>
          <p className={t.mute}>Due {dayWord(`${dueOn}T12:00:00`)}. Done ticks itself off.</p>
          <button type="button" className={t.go} onClick={onClose}>
            Done
          </button>
        </div>
      ) : (
        <>
          {suggested.length > 0 && (
            <div className={t.rows} style={{ gap: 6 }}>
              <span className={t.mute}>From the brief</span>
              {suggested.map((s) => pick({ id: s!.id, name: s!.name, domain: s!.domain }))}
            </div>
          )}
          <label className={t.field}>
            Find a skill
            <input
              type="search"
              value={find}
              onChange={(e) => setFind(e.target.value)}
              placeholder="Transitions, circles, ratios"
              autoComplete="off"
              enterKeyHint="search"
            />
          </label>
          {found.length > 0 && (
            <div className={t.rows} style={{ gap: 6 }}>
              {found
                .filter((s) => !start.includes(s.id))
                .map((s) => pick({ id: s.id, name: s.name, domain: s.domain }))}
            </div>
          )}
          {q && found.length === 0 && <p className={t.mute}>No skill by that name.</p>}
          <div className={t.field}>
            Due
            <Seg
              label="Due"
              value={when}
              onChange={setWhen}
              options={[
                ...(student.next ? [{ id: "next" as const, name: "Next session" }] : []),
                { id: "three", name: "In 3 days" },
                { id: "week", name: "In a week" },
              ]}
            />
          </div>
          {error && (
            <p className={t.error} role="alert">
              {error}
            </p>
          )}
          <button type="button" className={t.go} disabled={busy} onClick={submit}>
            {busy ? "Assigning" : picked.length > 1 ? `Assign ${picked.length} skills` : "Assign"}
          </button>
        </>
      )}
    </Sheet>
  );
}
