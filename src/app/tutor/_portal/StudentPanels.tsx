"use client";

// The panels beside Next lesson on a student's page:
//   LastExam  the latest full-length exam: the total, how far each half moved, and the skills that lost
//             the most points
//   MyNotes   the tutor's own words, saved as they type
import { useEffect, useRef, useState } from "react";
import { signed } from "@/components/portal-kit/format";
import { Meter, Pill, glass } from "@/components/portal-kit/kit";
import type { ExamGlance } from "@/lib/tutor-portal/brief";
import type { StudentView } from "@/lib/tutor-portal/types";
import { Empty } from "./Bits";
import { actionSaveNote } from "./teach-actions";
import { dayWord, useTutor } from "./tutorData";
import s from "./student.module.css";

function Change({ by }: { by: number | null }) {
  if (by === null || by === 0) return null;
  return <Pill tone={by > 0 ? "good" : "bad"}>{signed(by)}</Pill>;
}

export function LastExam({ exam }: { exam: ExamGlance | null }) {
  // the longest bar is the skill that cost the most
  const most = Math.max(1, ...(exam?.costly ?? []).map((c) => c.points));
  return (
    <section className={`${glass} ${s.panel}`} aria-labelledby="exam">
      <header>
        <h2 id="exam">Last exam</h2>
        {exam && <small>{dayWord(exam.at)}</small>}
      </header>
      {!exam ? (
        <Empty title="No exam yet" line="The score and the skills that lost points show here." />
      ) : (
        <>
          <div className={s.total}>
            <b>{exam.total}</b>
            <Change by={exam.change} />
            {exam.reading.change !== null && exam.math.change !== null && (
              <p>
                {signed(exam.reading.change)} Reading and Writing
                <br />
                {signed(exam.math.change)} Math
              </p>
            )}
          </div>
          {exam.costly.length > 0 && (
            <div className={s.pairs}>
              <h3>Points lost</h3>
              {exam.costly.map((c) => (
                <div key={c.name}>
                  <span>{c.name}</span>
                  <Meter value={c.points / most} label={`${c.name}: ${c.points} points lost`} />
                  <b>{c.points}</b>
                </div>
              ))}
            </div>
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
