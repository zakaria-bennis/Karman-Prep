"use client";

// The private link after sending: where they stand, the two times they book, and the two thank-yous, which only the
// founder sends, after he has seen them live.
import { useState } from "react";
import { LATER, type Stage } from "./words";
import { DAYS, TIMES } from "./when";
import s from "./later.module.css";

const NOW: Record<Stage, number> = {
  wait: 0,
  call: 1,
  booked: 1,
  thanks: 1,
  exam: 2,
  sat: 2,
  paid: 2,
};

function Times({ of, go, onBook }: { of: "call" | "exam"; go: string; onBook: () => void }) {
  const [day, setDay] = useState<string>(DAYS[of][1]);
  const [time, setTime] = useState<string>(TIMES[of][1]);
  return (
    <>
      <div className={s.times} role="group" aria-label="Day">
        {DAYS[of].map((d) => (
          <button key={d} type="button" aria-pressed={d === day} onClick={() => setDay(d)}>
            {d.split(", ").map((x, i) => (i ? <b key={x}>{x}</b> : <small key={x}>{x}</small>))}
          </button>
        ))}
      </div>
      <div className={s.times} data-of="time" role="group" aria-label="Time">
        {TIMES[of].map((x) => (
          <button key={x} type="button" aria-pressed={x === time} onClick={() => setTime(x)}>
            <b>{x}</b>
          </button>
        ))}
      </div>
      <button type="button" className={`btn ${s.go}`} onClick={onBook}>
        <span className="lb">
          {go}: {day.split(", ")[1]}, {time}
        </span>
      </button>
    </>
  );
}

export default function Later({ stage, onStage }: { stage: Stage; onStage: (s: Stage) => void }) {
  const w = LATER[stage];
  const at = NOW[stage];
  return (
    <div className={s.later} key={stage}>
      <ul className={s.path} aria-label="Where you stand">
        {LATER.parts.map((p, i) => (
          <li
            key={p}
            data-s={i < at || stage === "paid" ? "done" : i === at ? "now" : "next"}
            aria-current={i === at ? "step" : undefined}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 12.500l4.200 4.200L19 7" />
            </svg>
            {p}
          </li>
        ))}
      </ul>
      <h1>{w.title}</h1>
      <p className={s.line}>{w.line}</p>
      {stage === "call" ? (
        <Times of="call" go={LATER.call.go} onBook={() => onStage("booked")} />
      ) : null}
      {stage === "booked" || stage === "sat" ? (
        <p className={s.when}>
          <b>{stage === "sat" ? "Sunday, January 17" : "Tuesday, January 12"}</b>
          <span>{stage === "sat" ? "10:00 AM" : "4:00 PM"}, your time</span>
        </p>
      ) : null}
      {stage === "sat" ? <p className={s.before}>{LATER.exam.before}</p> : null}
      {stage === "thanks" ? (
        <>
          <div className={s.card}>
            <span>{LATER.thanks.card}</span>
            <b>{LATER.thanks.amount}</b>
          </div>
          <button type="button" className={`btn ${s.go}`} onClick={() => onStage("exam")}>
            <span className="lb">{LATER.thanks.go}</span>
          </button>
        </>
      ) : null}
      {stage === "exam" ? (
        <>
          <p className={s.before}>{LATER.exam.before}</p>
          <Times of="exam" go={LATER.exam.go} onBook={() => onStage("sat")} />
        </>
      ) : null}
    </div>
  );
}
