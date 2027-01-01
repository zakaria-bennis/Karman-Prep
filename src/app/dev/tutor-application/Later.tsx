"use client";

// The private link after sending, on the same lake with the sun up: the wait, the two times they book, and what the
// founder says after each round.
import { useState } from "react";
import { LATER, type Stage } from "./words";
import { DAYS, TIMES } from "./when";
import f from "./form.module.css";
import s from "./later.module.css";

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
      <div className={s.times} role="group" aria-label="Time">
        {TIMES[of].map((x) => (
          <button key={x} type="button" aria-pressed={x === time} onClick={() => setTime(x)}>
            <b>{x}</b>
          </button>
        ))}
      </div>
      <button type="button" className="btn" onClick={onBook}>
        <span className="lb">
          {go}: {day.split(", ")[1]}, {time}
        </span>
      </button>
    </>
  );
}

export default function Later({
  stage,
  first,
  onStage,
}: {
  stage: Stage;
  first: string;
  onStage: (s: Stage) => void;
}) {
  const w = LATER[stage];
  return (
    <div className={f.step} key={stage}>
      <h1>{w.title(first)}</h1>
      {stage === "booked" || stage === "sat" ? (
        <p className={s.when}>
          <b>{stage === "sat" ? "Sunday, January 17" : "Tuesday, January 12"}</b>
          <span>{stage === "sat" ? "10:00 AM" : "4:00 PM"}, your time</span>
        </p>
      ) : null}
      <p className={f.line}>{w.line}</p>
      {"before" in w ? <p className={f.line}>{w.before}</p> : null}
      {"card" in w ? <p className={s.card}>{w.card}</p> : null}
      {stage === "call" ? (
        <Times of="call" go={LATER.call.go} onBook={() => onStage("booked")} />
      ) : null}
      {stage === "exam" ? (
        <Times of="exam" go={LATER.exam.go} onBook={() => onStage("sat")} />
      ) : null}
    </div>
  );
}
