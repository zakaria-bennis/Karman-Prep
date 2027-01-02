"use client";

// A mistake set as homework (founder, 2026-12-29: "Mix, or one skill"), on the Assign screen: up to twenty of the
// student's older mistakes across skills, or on one. How many each student has is on
// the screen before anything is sent: one student's from the start, several students' once it is ticked.
import { useCallback, useEffect, useState } from "react";
import {
  countFor,
  HOMEWORK_MISTAKES,
  mistakeSkill,
  MIXED,
  type MistakeCount,
} from "@/lib/play/mistake-homework";
import { SKILLS72 } from "@/lib/skills/ids72";
import { Tick } from "./AssignParts";
import { count } from "./AssignWho";
import { actionMistakeCounts } from "./actions";
import { Seg } from "./Bits";
import { toNewRows } from "./keptFocus";
import a from "./assign.module.css";
import kit from "@/components/portal-kit/kit.module.css";
import t from "./tutor.module.css";

/** Skills listed before "Show all". */
const SHOW = 8;

type Person = { clerkId: string; name: string; first: string };
/** What is ticked: a mix, or one skill, which is null until it is picked. */
export type MistakeChoice = { on: boolean; one: boolean; skill: string | null };
export const NO_MISTAKES: MistakeChoice = { on: false, one: false, skill: null };

type Counts = Record<string, MistakeCount>;

/** The counts of everyone on the screen, read once they are asked for. */
export function useMistakeCounts(
  source: { cohortId: string } | { clerkIds: string[] },
  on: boolean
) {
  const key = JSON.stringify(source);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    let live = true;
    actionMistakeCounts(JSON.parse(key))
      .then((r) => live && (r.ok ? setCounts(r.value) : setError(r.error)))
      .catch(() => live && setError("The mistakes didn't load. Check the connection."));
    return () => void (live = false);
  }, [key]);
  // someone else's: an answer still on its way for the one before is dropped
  useEffect(() => {
    setCounts(null);
    setError(null);
  }, [key]);
  const ask = on && !counts && !error;
  useEffect(() => (ask ? load() : undefined), [ask, load]);
  // with the error gone it is asked for again, above
  return { counts, error, again: () => setError(null) };
}

/** What is sent: the skill, or MIXED. Undefined until there is something to send: counted, a skill picked when it is
 *  one skill, and somebody with a mistake to fix. */
export function mistakesToSend(
  { on, one, skill }: MistakeChoice,
  counts: Counts | null,
  people: readonly Person[]
): string | undefined {
  const target = one ? skill : MIXED;
  return on &&
    counts &&
    target &&
    people.some((p) => counts[p.clerkId] && countFor(counts[p.clerkId], target))
    ? target
    : undefined;
}

export function AssignMistakes({
  people,
  choice,
  onChoice,
  counts,
  error,
  onAgain,
}: {
  /** Who it is for: one student, several, or the class. */
  people: readonly Person[];
  choice: MistakeChoice;
  onChoice: (next: MistakeChoice) => void;
  counts: Counts | null;
  error: string | null;
  onAgain: () => void;
}) {
  const { on, one, skill } = choice;
  const [all, setAll] = useState(false);
  const target = one ? skill : MIXED;
  const single = people.length === 1;
  const has = people.map((p) => ({
    ...p,
    n: counts?.[p.clerkId] && target ? countFor(counts[p.clerkId], target) : 0,
  }));
  const ready = on && counts !== null && target !== null;
  const nobody = ready && has.every((p) => p.n === 0);
  const inSkill = mistakeSkill(target);

  if (!on && single && counts?.[people[0].clerkId]?.all === 0)
    return (
      <div className={a.part}>
        <h3>Mistakes</h3>
        <p className={a.now}>{people[0].first} has no mistakes to fix</p>
      </div>
    );

  // the skills these students have mistakes in, the most first
  const skills = SKILLS72.map((s) => {
    const each = people.map((p) => counts?.[p.clerkId]?.skills[s.id] ?? 0).filter((n) => n > 0);
    return { ...s, students: each.length, n: each.reduce((x, y) => x + y, 0) };
  })
    .filter((s) => s.n > 0)
    .sort((x, y) => y.students - x.students || y.n - x.n);
  const listed = all ? skills : skills.filter((s, i) => i < SHOW || s.id === skill);

  return (
    <div className={a.part}>
      <h3>Mistakes</h3>
      <button
        type="button"
        className={a.row}
        data-kind="exam"
        aria-pressed={on}
        onClick={() => onChoice({ ...choice, on: !on })}
      >
        <Tick on={on} />
        <span>
          <b>Mistake set</b>
          <small>
            {single && ready && !nobody
              ? count(Math.min(HOMEWORK_MISTAKES, has[0].n), "question")
              : `Up to ${HOMEWORK_MISTAKES} older mistakes${single ? "" : " each"}`}
          </small>
        </span>
        <span>
          {on && !counts && !error ? "Counting" : single && ready ? `${has[0].n} to fix` : ""}
        </span>
      </button>
      {on && error && (
        <p className={t.error} role="alert">
          {error}{" "}
          <button type="button" className={kit.quiet} onClick={onAgain}>
            Try again
          </button>
        </p>
      )}
      {on && counts && (
        <>
          <Seg
            label="Which mistakes"
            options={[
              { id: "mix", name: "Mix" },
              { id: "one", name: "One skill" },
            ]}
            value={one ? "one" : "mix"}
            onChange={(id) => onChoice({ ...choice, one: id === "one" })}
          />
          {one && skills.length > 0 && (
            <ul className={a.who} aria-label="Skill">
              {listed.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    className={a.row}
                    data-kind={s.section === "Math" ? "math" : "rw"}
                    aria-pressed={skill === s.id}
                    onClick={() => onChoice({ ...choice, skill: skill === s.id ? null : s.id })}
                  >
                    <Tick on={skill === s.id} />
                    <span>
                      <b>{s.name}</b>
                      <small>{s.domain}</small>
                    </span>
                    <span>{single ? `${s.n} to fix` : count(s.students, "student")}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {one && !all && skills.length > listed.length && (
            <button
              type="button"
              className={kit.quiet}
              onClick={(e) => (toNewRows(e), setAll(true))}
            >
              Show all skills
            </button>
          )}
          {nobody || (one && !skills.length) ? (
            <p className={a.now} role="status">
              {single ? `${people[0].first} has no mistakes ` : "Nobody has mistakes "}
              {inSkill && skills.length ? `in ${inSkill.name}` : "to fix"}
            </p>
          ) : (
            ready &&
            !single && (
              <ul className={a.counts} aria-label="Mistakes to fix">
                {has.map((p) => (
                  <li key={p.clerkId}>
                    <span>{p.name}</span>
                    <b>{p.n || "None"}</b>
                  </li>
                ))}
              </ul>
            )
          )}
        </>
      )}
    </div>
  );
}
