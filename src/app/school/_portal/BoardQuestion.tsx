"use client";
/*
 * One question on the board, to teach a skill with: read from the back row, with nothing that gives the
 * answer away until the teacher shows it. No names and no counts: the class sees the question, not who
 * missed it.
 */
import { useState } from "react";
import { wordsOf } from "@/app/dashboard/student/_portal/mistakeLogData";
import type { ReviewQuestion } from "@/lib/school/review";
import { Question } from "./Question";
import { GO } from "./btn";
import b from "./board.module.css";

/** More letters than this and the words are set smaller, so a passage and its choices share the screen. */
const LONG = 450;
/** Fewer than this and they are set larger: the question is most of what is on the sheet. */
const SHORT = 180;

export function BoardQuestion({ name, q }: { name: string; q: ReviewQuestion }) {
  const [shown, setShown] = useState(false);
  const letters = wordsOf(q.sample).length + q.sample.choices.join("").length;
  return (
    <section className={b.board} aria-label={name}>
      <header className={b.head}>
        <h1>{name}</h1>
      </header>
      <div
        className={b.teach}
        data-long={letters > LONG || undefined}
        data-short={letters < SHORT || undefined}
      >
        <Question q={q} asking={!shown} board />
        <button type="button" className={GO} aria-pressed={shown} onClick={() => setShown(!shown)}>
          {shown ? "Hide the answer" : "Show the answer"}
        </button>
      </div>
    </section>
  );
}
