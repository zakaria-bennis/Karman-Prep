"use client";

// Next lesson: the skills still to be taught, each with why it is missed and what to do about it, at most
// five. A row's cross takes it out. Another is added from the field under them, which offers what else the
// student misses most before anything is typed.
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { glass } from "@/components/portal-kit/kit";
import { LoadingLogo } from "@/components/shared/LoadingLogo";
import { SKILLS72 } from "@/lib/skills/ids72";
import { PLAN_MAX, addToPlan, toTeach, type PlanItem } from "@/lib/tutor-portal/brief";
import { Empty } from "./Bits";
import { say, unsay } from "./keptFocus";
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

/** Where a student's or a class's two columns will be, while they are read: the glass is there at once, and the
 *  loading logo comes over it when that takes a while. */
export const Blank = () => (
  <>
    <div className={s.columns} aria-hidden="true">
      <div>
        <div className={`${glass} ${s.blank}`} />
      </div>
      <div>
        <div className={`${glass} ${s.blank}`} />
      </div>
    </div>
    <LoadingLogo />
  </>
);

const SECTION = new Map(SKILLS72.map((k) => [k.name, k.section as string]));
const FOUND_MAX = 5;

export function TeachList({
  title,
  items,
  plan,
  save,
  readOnly,
  error,
  promised,
  asked,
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
  /** What the family asked for when they booked: who asked, the skills and their own line. */
  asked?: { who: string; skills: string[]; note: string | null } | null;
  empty: { title: string; line: string };
  children?: ReactNode;
}) {
  const id = useId();
  const [find, setFind] = useState("");
  const [looking, setLooking] = useState(false);
  const next = toTeach(plan);
  const known = new Map(items.map((i) => [i.name, i]));
  // the lesson in the tutor's order; a skill of their own pick has only its reason
  const lesson: TeachItem[] = next.map(
    (p) => known.get(p.skill) ?? { name: p.skill, section: SECTION.get(p.skill) ?? "", says: p.why }
  );
  const adding = lesson.length > 0 ? "Add another skill" : "Add a skill";
  const full = next.length >= PLAN_MAX;
  const words = find.trim().toLowerCase();
  const offered: { name: string; line: string; why: string }[] = (
    words
      ? SKILLS72.filter((k) => `${k.name} ${k.domain}`.toLowerCase().includes(words)).map((k) => ({
          name: k.name,
          line: k.domain,
          why: "Your pick",
        }))
      : items.map((i) => ({ name: i.name, line: i.end ?? i.says, why: i.says }))
  )
    .filter((k) => !plan.some((p) => p.skill === k.name && !(p.covered && words)))
    .slice(0, FOUND_MAX);
  const box = useRef<HTMLDivElement>(null);
  /** To the one at this place in the list, or from its first back to the field. */
  const step = (e: KeyboardEvent, to: number) => {
    e.preventDefault();
    const hits = box.current?.querySelectorAll<HTMLElement>("ul button") ?? [];
    (to < 0 ? box.current?.querySelector("input") : hits[to])?.focus();
  };
  /** The list closes, and the keyboard is on the field it hangs from. */
  const shut = () => {
    box.current?.querySelector("input")?.focus();
    setLooking(false);
  };
  const add = (skill: string, why: string) => {
    save(addToPlan(plan, skill, why));
    setFind("");
    shut();
    say(`${skill} added.`);
  };
  const shows = looking && (words !== "" || offered.length > 0);
  // it opens by itself, which is only seen
  const listed = !shows
    ? null
    : offered.length === 0
      ? "No skill by that name."
      : `${offered.length} ${offered.length === 1 ? "skill" : "skills"} listed. Down arrow to choose.`;
  useEffect(() => {
    if (!listed) return;
    say(listed);
    return () => unsay(listed);
  }, [listed]);
  return (
    <section className={`${glass} ${s.panel} ${s.teach}`} aria-labelledby={id}>
      <header>
        <h2 id={id}>{title}</h2>
      </header>
      {asked && (
        <p className={s.promised}>
          <b>{asked.who} asked for</b>{" "}
          {asked.skills.length > 0
            ? new Intl.ListFormat("en-US").format(asked.skills)
            : `\u201c${asked.note}\u201d`}
          {asked.skills.length > 0 && asked.note && `. \u201c${asked.note}\u201d`}
        </p>
      )}
      {promised && !lesson.some((r) => promised.toLowerCase().includes(r.name.toLowerCase())) && (
        <p className={s.promised}>
          <b>You said you&apos;d cover</b> {promised}
        </p>
      )}
      {lesson.length > 0 ? (
        <ul className={s.picks}>
          {lesson.map((item) => (
            <li key={item.name} data-kind={item.section === "Math" ? "math" : "rw"}>
              <span>
                <b>{item.name}</b>
                <small>{item.todo ? `${item.says}. ${item.todo}.` : item.says}</small>
              </span>
              {item.end && <em>{item.end}</em>}
              {!readOnly && (
                <button
                  type="button"
                  aria-label={`Take ${item.name} out of the lesson`}
                  onClick={() => {
                    save(plan.filter((p) => p.skill !== item.name));
                    say(`${item.name} taken out.`);
                  }}
                >
                  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                    <path d="M7 7l10 10M17 7L7 17" />
                  </svg>
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <Empty title={empty.title} line={empty.line} />
      )}
      {!readOnly && !full && (
        <div
          ref={box}
          className={s.find}
          onFocus={() => setLooking(true)}
          onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setLooking(false)}
          onKeyDown={(e) => e.key === "Escape" && shut()}
        >
          <input
            type="search"
            value={find}
            placeholder={adding}
            aria-label={adding}
            onChange={(e) => {
              setFind(e.target.value);
              setLooking(true);
            }}
            onKeyDown={(e) => {
              // the arrows go into what was found and through it, and Enter takes the first
              if (e.key === "ArrowDown") return shows ? step(e, 0) : setLooking(true);
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              e.preventDefault();
              if (shows && words && offered[0]) add(offered[0].name, offered[0].why);
            }}
          />
          {shows && (
            <ul className={s.hits}>
              {offered.length === 0 ? (
                <li className={s.none}>No skill by that name.</li>
              ) : (
                offered.map((k, i) => (
                  <li key={k.name}>
                    <button
                      type="button"
                      onClick={() => add(k.name, k.why)}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowDown") step(e, i + 1);
                        if (e.key === "ArrowUp") step(e, i - 1);
                      }}
                    >
                      <b>{k.name}</b>
                      <small>{k.line}</small>
                    </button>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>
      )}
      {children && <div className={s.go}>{children}</div>}
      {error && (
        <p className={s.problem} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
