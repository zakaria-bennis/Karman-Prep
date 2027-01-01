"use client";
/*
 * Starting a practice: one skill, one length, one button. The skill is the one the class misses most, or
 * another picked from the list.
 */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PRACTICE_LENGTHS, USUAL_MINUTES, type PracticeMinutes } from "@/lib/school/practice-rules";
import { Panel } from "@/components/portal-kit/kit";
import { startPractice } from "../practice-actions";
import Sheet from "./Sheet";
import { Problem, useAct } from "./act";
import type { DomainList } from "./assignKit";
import { Found, Head } from "./bits";
import { GO, QUIET } from "./btn";
import { useTell } from "./Told";
import a from "./assign.module.css";
import p from "./practice.module.css";
import s from "./school.module.css";

interface Skill {
  id: string;
  name: string;
  why?: string | null;
  /** The practice whose most missed questions come back. */
  again?: string;
}

export function PracticeStart({
  classId,
  className,
  empty,
  first,
  suggested,
  domains,
}: {
  classId: string;
  className: string;
  /** Nobody is in the class yet. */
  empty: boolean;
  first: Skill;
  suggested: readonly Skill[];
  domains: readonly DomainList[];
}) {
  const router = useRouter();
  const { run, pending, problem } = useAct();
  const tell = useTell();
  const [skill, setSkill] = useState<Skill>(first);
  const [minutes, setMinutes] = useState<PracticeMinutes>(USUAL_MINUTES);
  const [picking, setPicking] = useState(false);
  const [find, setFind] = useState("");
  // it stays pressed until the next page is here
  const [going, setGoing] = useState(false);
  const q = find.trim().toLowerCase();
  const lists = [
    ...(!q && suggested.length
      ? [{ id: "suggested", label: "Suggested", skills: suggested as readonly Skill[] }]
      : []),
    ...domains
      .map((d) => ({
        id: d.id,
        label: d.label,
        skills: d.skills.filter((k) => k.name.toLowerCase().includes(q)) as readonly Skill[],
      }))
      .filter((d) => d.skills.length),
  ];
  const start = () => {
    setGoing(true);
    run(
      () => startPractice({ classId, skillId: skill.id, minutes, again: skill.again }),
      (r) => {
        if (!r.ok || !r.id) return setGoing(false);
        // it stands at the foot of the page that comes, whose heading is the skill's name alone
        tell(r.message, true);
        router.push(`/school/classes/${classId}/practice/${r.id}`);
      }
    );
  };
  const busy = pending || going;
  return (
    <div className={s.page}>
      <Head title="Practice" back={{ href: `/school/classes/${classId}`, label: className }} />
      <Panel label="Start a practice" className={p.start}>
        <header>
          <div>
            <h2>{skill.name}</h2>
            {skill.why && <p>{skill.why}</p>}
          </div>
          <button type="button" className={QUIET} onClick={() => setPicking(true)}>
            Pick another skill
          </button>
        </header>
        <fieldset className={p.lengths}>
          <legend>How long?</legend>
          {PRACTICE_LENGTHS.map((x) => (
            <label key={x.minutes}>
              <input
                type="radio"
                name="minutes"
                checked={minutes === x.minutes}
                onChange={() => setMinutes(x.minutes)}
              />
              <b>{x.minutes} minutes</b>
              <span>{x.questions} questions</span>
            </label>
          ))}
        </fieldset>
        <button
          type="button"
          className={`${GO} ${p.go}`}
          disabled={empty}
          aria-disabled={busy || undefined}
          aria-busy={busy || undefined}
          onClick={() => !busy && start()}
        >
          {empty ? "No students yet" : "Start practice"}
        </button>
        <Problem of={{ problem }} />
      </Panel>
      <Sheet open={picking} title="Pick a skill" onClose={() => setPicking(false)}>
        <div className={a.group}>
          <input
            className={s.input}
            type="search"
            placeholder="Find a skill"
            aria-label="Find a skill"
            data-first
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
          <Found n={q ? lists.reduce((n, d) => n + d.skills.length, 0) : null} />
          <div className={a.list} data-lenis-prevent>
            {lists.map((d) => (
              <section key={d.id}>
                <h3>{d.label}</h3>
                <ul>
                  {d.skills.map((k) => (
                    <li key={k.id}>
                      <button
                        type="button"
                        className={a.skill}
                        aria-pressed={skill.id === k.id}
                        onClick={() => {
                          setSkill(suggested.find((x) => x.id === k.id) ?? k);
                          setPicking(false);
                        }}
                      >
                        <span>
                          {k.name}
                          {k.why && <small>{k.why}</small>}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {!lists.length && <p className={s.note}>No skill by that name</p>}
          </div>
        </div>
      </Sheet>
    </div>
  );
}
