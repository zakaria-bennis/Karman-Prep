"use client";

// The panels beside Next lesson on a student's page:
//   LastExam  the latest full-length exam: the total, how far each half moved, and the skills that lost
//             the most points
//   MyNotes   the tutor's own words, saved as they type, and sent again by themselves when the connection was gone
import { useEffect, useRef, useState } from "react";
import { signed } from "@/components/portal-kit/format";
import kit from "@/components/portal-kit/kit.module.css";
import { Meter, Pill, glass } from "@/components/portal-kit/kit";
import type { ExamGlance } from "@/lib/tutor-portal/brief";
import type { StudentView } from "@/lib/tutor-portal/types";
import { Empty, Full } from "./Bits";
import { actionSaveNote } from "./teach-actions";
import { dayWord, useTutor } from "./tutorData";
import s from "./student.module.css";

function Change({ by }: { by: number | null }) {
  if (by === null || by === 0) return null;
  return <Pill tone={by > 0 ? "good" : "bad"}>{signed(by)}</Pill>;
}

/** "Nov 23", and "Jan 30, 2026" once that is another year. */
function examDay(iso: string) {
  const word = dayWord(iso);
  const year = new Date(iso).getFullYear();
  return /\d/.test(word) && year !== new Date().getFullYear() ? `${word}, ${year}` : word;
}

export function LastExam({ exam }: { exam: ExamGlance | null }) {
  // the longest bar is the skill that cost the most
  const most = Math.max(1, ...(exam?.costly ?? []).map((c) => c.points));
  return (
    <section className={`${glass} ${s.panel}`} aria-labelledby="exam">
      <header>
        <h2 id="exam">Last exam</h2>
        {exam && <small>{examDay(exam.at)}</small>}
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
                <span className="sr-only">, </span>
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
/** A save that never reached Karman is sent again by itself: after this long, then twice as long each time. */
const AGAIN_AFTER = 5_000;
const AGAIN_MOST = 60_000;

/** Words not saved yet, by student. They outlive the student's page, so coming back finds them, and while
 *  there are any the browser asks before the tab is closed or reloaded. */
const unsaved = new Map<string, string>();
/** Which copy of a student's notes sends their words: the newest. The one on a page left behind goes on
 *  trying until its words are saved or the page is opened again. */
/** The most characters they hold (teach-actions.ts). */
const MOST = 4000;
const keeper = new Map<string, object>();
const askFirst = (e: BeforeUnloadEvent) => e.preventDefault();
function hold(id: string, body: string | null) {
  if (body === null) unsaved.delete(id);
  else unsaved.set(id, body);
  if (unsaved.size > 0) window.addEventListener("beforeunload", askFirst);
  else window.removeEventListener("beforeunload", askFirst);
}

export function MyNotes({
  v,
  onSaved,
}: {
  v: Pick<StudentView, "clerkId" | "first" | "myNote">;
  /** With the words now kept: `v` was read before them. */
  onSaved?: (words: string) => void;
}) {
  const { readOnly } = useTutor();
  const id = v.clerkId;
  const [text, setText] = useState(() => unsaved.get(id) ?? v.myNote);
  const [said, setSaid] = useState<{ words: string; failed?: boolean }>({ words: "" });
  const saved = useRef(v.myNote);
  const told = useRef(onSaved);
  told.current = onSaved;
  const typed = useRef(text);
  /** The words on their way now, so nothing sends the same ones twice. */
  const sending = useRef<string | null>(null);
  const timer = useRef(0);
  const wait = useRef(AGAIN_AFTER);
  const me = useRef({});
  const save = useRef(async () => {});
  useEffect(() => {
    const soon = (after: number) => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void save.current(), after);
    };
    save.current = async () => {
      window.clearTimeout(timer.current);
      if (keeper.get(id) !== me.current) return;
      const body = typed.current;
      if (readOnly || body === sending.current) return;
      if (body === saved.current && sending.current === null) return hold(id, null);
      sending.current = body;
      const r = await actionSaveNote({ studentClerkId: id, body }).catch(() => null);
      if (sending.current === body) sending.current = null;
      if (r?.ok) {
        saved.current = body;
        told.current?.(body);
        wait.current = AGAIN_AFTER;
        if (unsaved.get(id) === body) hold(id, null);
      }
      // more was typed meanwhile: that is what the line under the heading is about now
      if (typed.current !== body) return soon(SAVE_AFTER);
      if (r?.ok) return setSaid({ words: "Saved" });
      setSaid({
        words: (r?.error ?? "That didn't save.").replace(/ Try again\.$/, ""),
        failed: true,
      });
      // refused is an answer; only one that never came is asked for again by itself
      if (r !== null) return;
      soon(wait.current);
      wait.current = Math.min(wait.current * 2, AGAIN_MOST);
    };
  }, [id, readOnly]);
  useEffect(() => {
    const self = me.current;
    let left = false;
    keeper.set(id, self);
    const back = () => {
      if (left && (keeper.get(id) !== self || !unsaved.has(id)))
        window.removeEventListener("online", back);
      else void save.current();
    };
    // words kept from an earlier visit to this page are sent now
    back();
    window.addEventListener("online", back);
    return () => {
      // leaving the page saves what is still waiting, and goes on trying while the connection is gone
      left = true;
      back();
    };
  }, [id]);
  return (
    <section className={`${glass} ${s.panel} ${s.notes}`} aria-labelledby="mine">
      <header>
        <h2 id="mine">My notes</h2>
        <small role="status">{said.words}</small>
        {said.failed && (
          <button type="button" className={kit.quiet} onClick={() => void save.current()}>
            Try again
          </button>
        )}
      </header>
      <textarea
        value={text}
        maxLength={MOST}
        readOnly={readOnly}
        aria-label={`My notes on ${v.first}`}
        placeholder={`What helps ${v.first}? Students and parents never see this.`}
        onChange={(e) => {
          setText(e.target.value);
          typed.current = e.target.value;
          hold(id, e.target.value);
          setSaid({ words: "" });
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => void save.current(), SAVE_AFTER);
        }}
        onBlur={() => void save.current()}
      />
      <Full of={text} most={MOST} />
    </section>
  );
}
