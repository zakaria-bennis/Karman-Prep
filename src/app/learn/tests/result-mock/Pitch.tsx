"use client";

import { Go } from "@/components/quiz-flows/FlowStage";
import s from "@/components/learn/exam/exam.module.css";
import m from "./pitch.module.css";

interface Plan {
  name: string;
  price: string;
  what: string;
}

const ADVICE = [
  ["Nonlinear functions cost you the most", "40 points. Five of seven missed. Start here."],
  ["You ran slow in Math", "Nine questions took over a minute and a half longer than they should."],
  [
    "Standard English Conventions is the quickest win",
    "Six of twelve right, and its rules can be learned in a week.",
  ],
] as const;

export function Pitch({ v, plans }: { v: "a" | "b" | "c"; plans: Plan[] }) {
  const best = plans[3];
  const advice = (
    <div className={s.block}>
      <h2 className={s.label}>What we would do next</h2>
      <ol className={m.advice}>
        {ADVICE.map(([title, text], i) => (
          <li key={title}>
            <b>{i + 1}</b>
            <p>
              <strong>{title}</strong>
              <span>{text}</span>
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
  if (v === "a")
    return (
      <section className={`${s.pane} ${m.pitch}`}>
        {advice}
        <div className={m.gap}>
          <p className={m.goal}>
            <span>You are at</span> <b>1090</b> <span>and you want</span> <b>1400</b>
          </p>
          <p className={m.lead}>
            That is 310 points in 14 weeks. It is more than a class can promise.
          </p>
        </div>
        <div className={m.one}>
          <div>
            <h2 className={m.name}>{best.name}</h2>
            <p className={m.lead}>{best.what}, who starts from this exact report.</p>
          </div>
          <Go href="#">Book a free placement call</Go>
        </div>
        <a className={s.quiet} href="#">
          See every plan
        </a>
      </section>
    );
  if (v === "b")
    return (
      <section className={`${s.pane} ${m.pitch}`}>
        {advice}
        <div className={s.block}>
          <h2 className={s.label}>Four ways to get from 1090 to 1400</h2>
          <ul className={m.four}>
            {plans.map((p) => (
              <li key={p.name} data-best={p === best || undefined}>
                {p === best ? <em>Fits you best</em> : null}
                <strong>{p.name}</strong>
                <span>{p.what}</span>
                <b>{p.price}</b>
              </li>
            ))}
          </ul>
        </div>
        <div className={s.actions}>
          <Go href="#">Book a free placement call</Go>
          <a className={s.quiet} href="#">
            Keep practicing free
          </a>
        </div>
      </section>
    );
  return (
    <section className={`${s.pane} ${m.pitch}`}>
      <div className={m.note}>
        <div className={m.who} aria-hidden="true">
          K
        </div>
        <div>
          <h2 className={s.label}>A note on your exam</h2>
          <p>
            You are at 1090 and you want 1400. That is 310 points in 14 weeks, and it can be done,
            but not by practicing alone.
          </p>
          <p>
            Most of your lost points sit in three places: nonlinear functions, punctuation
            boundaries and linear equations. You also ran slow in Math, which costs you the last
            questions of each module.
          </p>
          <p>
            Our honest advice is a tutor who starts from this report. On a free call we go through
            it with you and tell you what we would do each week.
          </p>
        </div>
      </div>
      <div className={s.actions}>
        <Go href="#">Book a free placement call</Go>
        <a className={s.quiet} href="#">
          See every plan
        </a>
        <a className={s.quiet} href="#">
          Keep practicing free
        </a>
      </div>
    </section>
  );
}
