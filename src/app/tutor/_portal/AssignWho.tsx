"use client";

// Who the homework is for (Assign.tsx). A class: the whole class, or one student in it. A tutor's own
// students: the row opens one, and the ticks beside the rows pick several, with one press for all of them.
// A long list has a search over it; whoever is ticked stays ticked while it is used.
import { useState } from "react";
import type { AssignStudent } from "@/lib/tutor-portal/assign-view";
import type { Findings } from "@/lib/tutor-portal/findings";
import { nameHas, plainName } from "@/lib/tutor-portal/find-name";
import { Initials, Tick } from "./AssignParts";
import { SEARCH_FROM } from "./Bits";
import a from "./assign.module.css";
import kit from "@/components/portal-kit/kit.module.css";
import t from "./tutor.module.css";

export const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

type Read = Readonly<Record<string, Pick<Findings, "teach"> | null>>;

/** Their weakest skill, the first one the detail lists. Until their answers are read, the line is empty. */
function spotOf(s: AssignStudent, findings?: Read): string {
  const read = findings?.[s.clerkId];
  const first = s.weak[0] ?? read?.teach[0];
  if (first) return `Weakest: ${first.name}`;
  return read || !findings ? "No weak spot yet" : "\u00a0";
}

export type Off = { clerkId: string; name: string; why: string };

export function AssignWho({
  students,
  off = [],
  away,
  findings,
  group,
  whole,
  picked,
  onOpen,
  onWhole,
  onPick,
  onNext,
}: {
  students: readonly AssignStudent[];
  /** Whoever no homework is set for now, with why: seen in the list, and not chosen. */
  off?: readonly Off[];
  /** Until when a student is away, in words: said in the place of their weakest skill. */
  away: (id: string) => string | null;
  /** What was read of their answers, by Clerk id; left out where nothing is read (the tour). */
  findings?: Read;
  /** A class, which has a "Whole class" row and no ticks. */
  group: boolean;
  whole: boolean;
  /** The users.ids chosen now. */
  picked: readonly string[];
  /** This one alone. */
  onOpen: (id: string) => void;
  onWhole: () => void;
  onPick: (ids: string[]) => void;
  /** On a phone, on to the homework for whoever is ticked. */
  onNext: () => void;
}) {
  const [find, setFind] = useState("");
  const words = plainName(find);
  const found = students.filter((s) => nameHas(s.name, words));
  const out = off.filter((s) => nameHas(s.name, words));
  const several = !group && students.length > 1;
  const every = picked.length === students.length;
  const one = picked.length === 1 ? students.find((s) => s.id === picked[0]) : undefined;
  return (
    <section className={`${t.glass} ${a.whoCard}`} aria-labelledby="assign-who">
      <h2 id="assign-who">Who</h2>
      {students.length + off.length >= SEARCH_FROM && (
        <input
          type="search"
          className={a.find}
          value={find}
          placeholder="Find a student"
          aria-label="Find a student"
          autoComplete="off"
          onChange={(e) => setFind(e.target.value)}
        />
      )}
      {words && found.length + out.length === 0 && <p role="status">No student by that name.</p>}
      <ul className={a.who}>
        {group && !words && (
          <li>
            <button type="button" className={a.person} aria-current={whole} onClick={onWhole}>
              <Initials name="All" all />
              <span>
                <b>Whole class</b>
                <small>{count(students.length, "student")}</small>
              </span>
              <span />
            </button>
          </li>
        )}
        {several && !words && (
          <li>
            <button
              type="button"
              className={`${a.person} ${a.every}`}
              role="checkbox"
              aria-checked={every ? true : picked.length ? "mixed" : false}
              onClick={() => onPick(every ? [] : students.map((s) => s.id))}
            >
              <Tick on={every} />
              <Initials name="All" all />
              <span>
                <b>All students</b>
                <small>{count(students.length, "student")}</small>
              </span>
            </button>
          </li>
        )}
        {found.map((s) => {
          const on = !whole && picked.includes(s.id);
          const row = (
            <button
              type="button"
              className={a.person}
              aria-current={on && picked.length === 1}
              onClick={() => onOpen(s.id)}
            >
              <Initials name={s.name} />
              <span>
                <b>{s.name}</b>
                <small>{away(s.id) ?? spotOf(s, findings)}</small>
              </span>
              <span>{s.last?.total ?? ""}</span>
            </button>
          );
          return several ? (
            <li key={s.id} className={a.pick} data-on={on || undefined}>
              <button
                type="button"
                className={a.box}
                role="checkbox"
                aria-checked={on}
                aria-label={s.name}
                onClick={() => onPick(on ? picked.filter((id) => id !== s.id) : [...picked, s.id])}
              >
                <Tick on={on} />
              </button>
              {row}
            </li>
          ) : (
            <li key={s.id}>{row}</li>
          );
        })}
        {out.map((s) => (
          <li key={s.clerkId} className={several ? a.pick : undefined}>
            {several && <span />}
            <div className={a.person}>
              <Initials name={s.name} />
              <div>
                <b>{s.name}</b>
                <small>{s.why}</small>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {several && picked.length > 0 && (
        <button type="button" className={`${kit.go} ${a.onward}`} onClick={onNext}>
          {`Homework for ${one ? one.first : count(picked.length, "student")}`}
        </button>
      )}
    </section>
  );
}
