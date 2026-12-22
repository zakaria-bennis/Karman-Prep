"use client";

// Teach next: every skill worth a session, the most points first, each with why it is missed and what
// to do about it. Pressing one puts it in the plan, and its ring shows the order it will be taught in;
// pressing it again takes it out. A skill that is not listed is found by typing.
import { useId, useState, type ReactNode } from "react";
import { glass } from "@/components/portal-kit/kit";
import { SKILLS72 } from "@/lib/skills/ids72";
import { PLAN_MAX, addToPlan, type PlanItem } from "@/lib/tutor-portal/brief";
import { Empty } from "./Bits";
import s from "./student.module.css";

export interface TeachItem {
  name: string;
  section: string;
  /** Why it is missed, or who misses it. */
  says: string;
  /** What to do in the session. */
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
/** Rows shown before "Show more". */
const SHOW = 6;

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
  // the plan as the page opened, first and in its order; pressing a row never moves it
  const [opened] = useState(() => plan.map((p) => p.skill));
  const place = (name: string) => {
    const at = opened.indexOf(name);
    return at < 0 ? opened.length : at;
  };
  // what is planned but not in the findings (the tutor's own pick, a promise) is listed too
  const every: TeachItem[] = [
    ...items,
    ...plan
      .filter((p) => !items.some((i) => i.name === p.skill))
      .map((p) => ({ name: p.skill, section: SECTION.get(p.skill) ?? "", says: p.why })),
  ].sort((a, b) => place(a.name) - place(b.name));
  const rows = all
    ? every
    : every.filter((r, i) => i < SHOW || plan.some((p) => p.skill === r.name));
  const full = plan.length >= PLAN_MAX;
  const words = find.trim().toLowerCase();
  const hits = words
    ? SKILLS72.filter(
        (k) =>
          !every.some((r) => r.name === k.name) &&
          `${k.name} ${k.domain}`.toLowerCase().includes(words)
      ).slice(0, FOUND_MAX)
    : [];
  const flip = (row: TeachItem) =>
    save(
      plan.some((p) => p.skill === row.name)
        ? plan.filter((p) => p.skill !== row.name)
        : addToPlan(plan, row.name, row.says)
    );
  return (
    <section className={`${glass} ${s.panel} ${s.teach}`} aria-labelledby={id}>
      <header>
        <h2 id={id}>{title}</h2>
        {plan.length > 0 && (
          <small>
            {plan.length} of {PLAN_MAX}
          </small>
        )}
      </header>
      {promised && !every.some((r) => promised.toLowerCase().includes(r.name.toLowerCase())) && (
        <p className={s.promised}>
          <b>You said you&apos;d cover</b> {promised}
        </p>
      )}
      {rows.length === 0 ? (
        <Empty title={empty.title} line={empty.line} />
      ) : (
        <ul className={s.picks}>
          {rows.map((row) => {
            const at = plan.findIndex((p) => p.skill === row.name);
            const covered = at >= 0 && plan[at].covered;
            return (
              <li key={row.name}>
                <button
                  type="button"
                  aria-pressed={at >= 0}
                  data-kind={row.section === "Math" ? "math" : "rw"}
                  disabled={readOnly || (at < 0 && full)}
                  onClick={() => flip(row)}
                >
                  <i aria-hidden="true">
                    {covered ? (
                      <svg viewBox="0 0 24 24" width="18" height="18">
                        <path d="M5.500 12.500l4.500 4.500 8.500-10" />
                      </svg>
                    ) : at >= 0 ? (
                      <span key={at}>{at + 1}</span>
                    ) : null}
                  </i>
                  <span>
                    <b>{row.name}</b>
                    <small>
                      {covered ? "Covered" : row.todo ? `${row.says}. ${row.todo}.` : row.says}
                    </small>
                  </span>
                  {row.end && <em>{row.end}</em>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {rows.length < every.length && (
        <button type="button" className={s.more} onClick={() => setAll(true)}>
          Show {every.length - rows.length} more
        </button>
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
      {full && !readOnly && <p className={s.quiet}>Five is the most for one session.</p>}
      {error && (
        <p className={s.problem} role="alert">
          {error}
        </p>
      )}
      {children && <div className={s.go}>{children}</div>}
    </section>
  );
}
