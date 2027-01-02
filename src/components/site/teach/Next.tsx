"use client";

// Where somebody stands after sending, on the same lake with the sun up: the wait, the two times they book, and what we
// say after each round. It opens from the button in our emails (/teach/next) and, in their own browser, from /teach.
import { useState, useSyncExternalStore } from "react";
import { bookTime } from "@/app/(site)/teach/next/actions";
import type { Sent } from "@/lib/apply/kept";
import { dateOnly, dayText, hearBy, shortDay, timeText, zoneOr } from "@/lib/apply/when";
import { NEXT as N, TEACH as W } from "@/lib/marketing/teach-copy";
import { whyNot } from "./useFiles";
import f from "./form.module.css";
import s from "./next.module.css";

const never = () => () => {};
/** The clock of the device they read it on; null while the server draws the page. */
const useZone = () =>
  useSyncExternalStore(
    never,
    () => zoneOr(Intl.DateTimeFormat().resolvedOptions().timeZone),
    () => null
  );

function Times({ sent, zone, onSent }: { sent: Sent; zone: string; onSent: (s: Sent) => void }) {
  const days = [...new Set(sent.times.map((t) => shortDay(t, zone)))];
  const [chosen, setChosen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const at = chosen && sent.times.includes(chosen) ? chosen : sent.times[0];
  if (!at) return <p className={f.line}>{N.none}</p>;
  const day = shortDay(at, zone);
  const book = async () => {
    if (busy) return;
    setBusy(true);
    setProblem("");
    const r = await bookTime({ token: sent.token, at }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setProblem(whyNot(r?.why ?? "server"));
    if (r.taken) setProblem(N.taken);
    onSent(r.sent);
  };
  return (
    <>
      <div className={s.times} role="group" aria-label={N.day}>
        {days.map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={d === day}
            onClick={() => setChosen(sent.times.find((t) => shortDay(t, zone) === d)!)}
          >
            {d.split(", ").map((x, i) => (i ? <b key={x}>{x}</b> : <small key={x}>{x}</small>))}
          </button>
        ))}
      </div>
      <div className={s.times} role="group" aria-label={N.time}>
        {sent.times
          .filter((t) => shortDay(t, zone) === day)
          .map((t) => (
            <button key={t} type="button" aria-pressed={t === at} onClick={() => setChosen(t)}>
              <b>{timeText(t, zone)}</b>
            </button>
          ))}
      </div>
      {problem ? (
        <p className={f.problem} role="alert">
          <span>{problem}</span>
        </p>
      ) : null}
      <button type="button" className="btn" onClick={() => void book()} disabled={busy}>
        <span className="lb">
          {N.call.go}: {day.split(", ")[1]}, {timeText(at, zone)}
        </span>
      </button>
    </>
  );
}

export default function Next({ sent, onSent }: { sent: Sent; onSent: (s: Sent) => void }) {
  const zone = useZone();
  const { stage, first, thanks } = sent;
  const line = () => {
    if (stage === "wait") return zone ? W.sent.day(hearBy(sent.sent, sent.hearDays, zone)) : "";
    if (stage === "exam") return N.exam.line(thanks.exam);
    if (stage === "done") return sent.decideBy ? N.done.line(dateOnly(sent.decideBy)) : N.done.soon;
    if (stage === "not") return sent.met ? N.not.metLine : N.not.line;
    return N[stage].line;
  };
  const booked = (stage === "booked" || stage === "sat") && sent.at && zone;
  return (
    <div className={f.step} key={stage}>
      <h1>{N[stage].title(first)}</h1>
      {booked ? (
        <p className={s.when}>
          <b>{dayText(sent.at!, zone)}</b>
          <span>{N.yourTime(timeText(sent.at!, zone))}</span>
        </p>
      ) : null}
      <p className={f.line}>{line()}</p>
      {stage === "exam" || stage === "sat" ? <p className={f.line}>{N.scores}</p> : null}
      {stage === "through" && sent.card ? (
        <p className={s.card}>{N.callCard(thanks.call)}</p>
      ) : null}
      {stage === "done" && sent.card ? <p className={s.card}>{N.examCard(thanks.exam)}</p> : null}
      {(stage === "call" || stage === "exam") && zone ? (
        <Times sent={sent} zone={zone} onSent={onSent} />
      ) : null}
    </div>
  );
}
