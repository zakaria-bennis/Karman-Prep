"use client";

// The panels beside Next lesson on a student's page:
//   Habits    how this student works: what costs them points whatever the skill, with their own
//             numbers and one thing to do about it (src/lib/tutor-portal/findings.ts)
//   LastExam  the latest full-length exam: the total, both halves, what cost the most points, where
//             they ran slow
//   MyNotes   the tutor's own words, saved as they type
import { useEffect, useRef, useState } from "react";
import { signed } from "@/components/portal-kit/format";
import { Meter, Pill, glass } from "@/components/portal-kit/kit";
import type { ExamGlance } from "@/lib/tutor-portal/brief";
import { ENOUGH_ANSWERS, type Findings } from "@/lib/tutor-portal/findings";
import type { StudentView } from "@/lib/tutor-portal/types";
import { Empty } from "./Bits";
import { actionSaveNote } from "./teach-actions";
import { dateLong, useTutor } from "./tutorData";
import s from "./student.module.css";

export function Habits({ findings, first }: { findings: Findings | null; first: string }) {
  const enough = !!findings && findings.answers >= ENOUGH_ANSWERS;
  return (
    <section className={`${glass} ${s.panel}`} aria-labelledby="habits">
      <header>
        <h2 id="habits">How {first} works</h2>
      </header>
      {!findings ? (
        <Empty title="This didn't load" line="Open the page again in a moment." />
      ) : !enough ? (
        <div className={s.soFar}>
          <p>
            Known after {ENOUGH_ANSWERS} answers. {findings.answers} so far.
          </p>
          <Meter
            value={findings.answers / ENOUGH_ANSWERS}
            label={`${findings.answers} of ${ENOUGH_ANSWERS} answers`}
          />
        </div>
      ) : findings.habits.length === 0 ? (
        <Empty
          title="Nothing stands out"
          line={`${first} works steadily: no habit costs points.`}
        />
      ) : (
        <ul className={s.habits}>
          {findings.habits.map((h) => (
            <li key={h.id}>
              <b>{h.title}</b>
              <p>{h.says}</p>
              {h.pairs.length > 0 && (
                <div className={s.pairs}>
                  {h.pairs.map((p) => (
                    <div key={p.name}>
                      <span>{p.name}</span>
                      <Meter value={p.value} label={`${p.name}: ${p.say}`} />
                      <b>{p.say}</b>
                    </div>
                  ))}
                </div>
              )}
              <p className={s.todo}>{h.todo}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Change({ by }: { by: number | null }) {
  if (by === null || by === 0) return null;
  return <Pill tone={by > 0 ? "good" : "bad"}>{signed(by)}</Pill>;
}

export function LastExam({ exam }: { exam: ExamGlance | null }) {
  return (
    <section className={`${glass} ${s.panel}`} aria-labelledby="exam">
      <header>
        <h2 id="exam">Last exam</h2>
        {exam && <small>{dateLong(exam.at)}</small>}
      </header>
      {!exam ? (
        <Empty title="No exam yet" line="The score and what cost points show here after one." />
      ) : (
        <>
          <p className={s.total}>
            <b>{exam.total}</b>
            <Change by={exam.change} />
          </p>
          <div className={s.pairs} data-wide="">
            {(
              [
                ["Reading and Writing", exam.reading],
                ["Math", exam.math],
              ] as const
            ).map(([name, x]) => (
              <div key={name}>
                <span>{name}</span>
                <Meter value={(x.score - 200) / 600} label={`${name}: ${x.score} of 800`} />
                <b>{x.score}</b>
              </div>
            ))}
          </div>
          {exam.costly.length > 0 && (
            <div className={s.costly}>
              <h3>Cost the most</h3>
              <ul>
                {exam.costly.map((c) => (
                  <li key={c.name}>
                    <span>{c.name}</span>
                    <b>
                      {c.points} {c.points === 1 ? "point" : "points"}
                    </b>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {exam.slow.count > 0 && (
            <p className={s.quiet}>
              Slow on {exam.slow.count} of {exam.slow.of}
              {exam.slow.domains[0] ? `, most in ${exam.slow.domains[0].name}` : ""}.
            </p>
          )}
        </>
      )}
    </section>
  );
}

const SAVE_AFTER = 900;

export function MyNotes({ v }: { v: Pick<StudentView, "clerkId" | "first" | "myNote"> }) {
  const { readOnly } = useTutor();
  const [text, setText] = useState(v.myNote);
  const [said, setSaid] = useState<"" | "Saved" | string>("");
  const saved = useRef(v.myNote);
  const typed = useRef(v.myNote);
  const timer = useRef(0);
  const id = v.clerkId;
  const save = useRef(async () => {});
  useEffect(() => {
    save.current = async () => {
      window.clearTimeout(timer.current);
      const body = typed.current;
      if (readOnly || body === saved.current) return;
      const r = await actionSaveNote({ studentClerkId: id, body }).catch(() => null);
      if (r?.ok) saved.current = body;
      setSaid(r?.ok ? "Saved" : (r?.error ?? "That didn't save. Try again."));
    };
  }, [id, readOnly]);
  // leaving the page saves what is still waiting
  useEffect(() => () => void save.current(), []);
  return (
    <section className={`${glass} ${s.panel} ${s.notes}`} aria-labelledby="mine">
      <header>
        <h2 id="mine">My notes</h2>
        <small role="status">{said}</small>
      </header>
      <textarea
        value={text}
        maxLength={4000}
        readOnly={readOnly}
        aria-label={`My notes on ${v.first}`}
        placeholder={`What helps ${v.first}? Students and parents never see this.`}
        onChange={(e) => {
          setText(e.target.value);
          typed.current = e.target.value;
          setSaid("");
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => void save.current(), SAVE_AFTER);
        }}
        onBlur={() => void save.current()}
      />
    </section>
  );
}
