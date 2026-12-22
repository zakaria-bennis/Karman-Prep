"use client";

// Next lesson: the skills still to be taught, each with why it is missed and what to do about it, at most
// five. What else is worth a lesson waits under After that. Pressing a row's sign moves it from one to the
// other; what was covered already is only named. A skill that is not listed is found by typing.
import { useId, useState, type ReactNode } from "react";
import { glass } from "@/components/portal-kit/kit";
import { SKILLS72 } from "@/lib/skills/ids72";
import { PLAN_MAX, addToPlan, toTeach, type PlanItem } from "@/lib/tutor-portal/brief";
import { names } from "@/lib/tutor-portal/findings";
import { Empty } from "./Bits";
import s from "./student.module.css";

export interface TeachItem {
  name: string;
  section: string;
  /** Why it is missed, or who misses it. */
  says: string;
  /** What to do in the lesson. */
  todo?: string;
  /** At the row's end: "6 of 9 missed". */
  end?: string;
}

/** Where a student's or a class's two columns will be, while they are read: the glass is there at once. */
export const Blank = () => (
  <div className={s.columns} aria-hidden="true">
    <div>
      <div className={`${glass} ${s.blank}`} />
    </div>
    <div>
      <div className={`${glass} ${s.blank}`} />
    </div>
  </div>
);

const SECTION = new Map(SKILLS72.map((k) => [k.name, k.section as string]));
const FOUND_MAX = 5;
/** Rows shown under After that before "Show more". */
const SHOW = 3;

export function TeachList({
  title,
  items,
  plan,
  save,
  readOnly,
  error,
  promised,
  empty,
  children,
}: {
  title: string;
  items: readonly TeachItem[];
  plan: PlanItem[];
  save: (next: PlanItem[]) => void;
  readOnly: boolean;
  error: string | null;
  /** What the tutor told the parents they would cover. */
  promised?: string | null;
  empty: { title: string; line: string };
  children?: ReactNode;
}) {
  const id = useId();
  const [find, setFind] = useState("");
  const [all, setAll] = useState(false);
  const next = toTeach(plan);
  const covered = plan.filter((p) => p.covered).map((p) => p.skill);
  const known = new Map(items.map((i) => [i.name, i]));
  // the lesson in the tutor's order; a skill of their own pick has only its reason
  const lesson: TeachItem[] = next.map(
    (p) => known.get(p.skill) ?? { name: p.skill, section: SECTION.get(p.skill) ?? "", says: p.why }
  );
  const after = items.filter((i) => !plan.some((p) => p.skill === i.name));
  const full = next.length >= PLAN_MAX;
  const words = find.trim().toLowerCase();
  const hits = words
    ? SKILLS72.filter(
        (k) =>
          !next.some((p) => p.skill === k.name) &&
          `${k.name} ${k.domain}`.toLowerCase().includes(words)
      ).slice(0, FOUND_MAX)
    : [];
  const row = (item: TeachItem, on: boolean) => (
    <li
      key={item.name}
      data-kind={item.section === "Math" ? "math" : "rw"}
      data-on={on || undefined}
    >
      <span>
        <b>{item.name}</b>
        <small>{item.todo ? `${item.says}. ${item.todo}.` : item.says}</small>
      </span>
      {item.end && <em>{item.end}</em>}
      {!readOnly && (
        <button
          type="button"
          aria-label={on ? `Take ${item.name} out of the lesson` : `Add ${item.name} to the lesson`}
          disabled={!on && full}
          onClick={() =>
            save(
              on ? plan.filter((p) => p.skill !== item.name) : addToPlan(plan, item.name, item.says)
            )
          }
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d={on ? "M7 7l10 10M17 7L7 17" : "M12 5.500v13M5.500 12h13"} />
          </svg>
        </button>
      )}
    </li>
  );
  return (
    <section className={`${glass} ${s.panel} ${s.teach}`} aria-labelledby={id}>
      <header>
        <h2 id={id}>{title}</h2>
      </header>
      {promised && !lesson.some((r) => promised.toLowerCase().includes(r.name.toLowerCase())) && (
        <p className={s.promised}>
          <b>You said you&apos;d cover</b> {promised}
        </p>
      )}
      {lesson.length > 0 ? (
        <ul className={s.picks}>{lesson.map((r) => row(r, true))}</ul>
      ) : (
        after.length === 0 && <Empty title={empty.title} line={empty.line} />
      )}
      {!readOnly && !full && (
        <div className={s.find}>
          <input
            type="search"
            value={find}
            placeholder="Add another skill"
            aria-label="Add another skill"
            onChange={(e) => setFind(e.target.value)}
          />
          {words && (
            <ul className={s.hits}>
              {hits.length === 0 ? (
                <li className={s.none}>No skill by that name.</li>
              ) : (
                hits.map((k) => (
                  <li key={k.id}>
                    <button
                      type="button"
                      onClick={() => {
                        save(addToPlan(plan, k.name, "Your pick"));
                        setFind("");
                      }}
                    >
                      <b>{k.name}</b>
                      <small>{k.domain}</small>
                    </button>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>
      )}
      {children && <div className={s.go}>{children}</div>}
      {after.length > 0 && (
        <>
          <h3 className={s.after}>{lesson.length > 0 ? "After that" : "Worth teaching"}</h3>
          <ul className={s.picks}>
            {(all ? after : after.slice(0, SHOW)).map((r) => row(r, false))}
          </ul>
          {!all && after.length > SHOW && (
            <button type="button" className={s.more} onClick={() => setAll(true)}>
              Show {after.length - SHOW} more
            </button>
          )}
        </>
      )}
      {covered.length > 0 && <p className={s.quiet}>Already taught: {names(covered)}</p>}
      {error && (
        <p className={s.problem} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
