"use client";

// An outside tutor's own sessions, in two pieces every page shares:
//   JoinNext     the way into the next one: its Zoom link, or, with none yet, where to add it
//   AddSession   sets one with a student: the day, the time, how long, and whether it is every week until
//                the SAT. Both see it, with the link; the status is written from it afterwards. A time the
//                tutor teaches at already is refused, with the reason, as soon as it is picked (useFits.ts).
//                It opens on the first time that is free (own-session-free.ts). A day that has passed is added
//                once unless the tutor asks for every week, and says that a status comes with it.
//                With several students it starts on who it is for, and nobody is chosen, so it is never set for
//                the wrong one. It always stays open and says what was added, on the next one with nothing
//                ahead, right after the last.
//                With the tutor's plan off it opens on that instead, before anything is filled in.
import { useEffect, useRef, useState } from "react";
import { Row, Say, Toggle } from "@/app/dashboard/student/_portal/settingsControls";
import settings from "@/app/dashboard/student/_portal/settings.module.css";
import kit from "@/components/portal-kit/kit.module.css";
import { LENGTHS, startOf } from "@/lib/tutor-portal/code-status";
import { MOST_WEEKS, weekly, weeksUntil } from "@/lib/tutor-portal/own-session-days";
import { freeTime } from "@/lib/tutor-portal/own-session-free";
import type { RosterStudent } from "@/lib/tutor-portal/types";
import { Sheet } from "./Bits";
import type { Go } from "./go";
import { Hears } from "./Hears";
import { land, say } from "./keptFocus";
import { atOf } from "./NewTime";
import { actionAddOwnSession } from "./own-session-actions";
import { PlanOff, planOff } from "./PlanOff";
import day from "./schedule.module.css";
import st from "./statuses.module.css";
import s from "./student.module.css";
import { clock, dateLong, useTutor } from "./tutorData";
import { useFits, zoneHere } from "./useFits";
import { useQuietRefresh } from "./useQuietRefresh";

export function JoinNext({
  url,
  onGo,
  quiet,
}: {
  url: string | null;
  onGo: Go;
  /** Beside something that matters more just now. */
  quiet?: boolean;
}) {
  const look = quiet ? kit.quiet : kit.go;
  return url ? (
    <a className={look} href={url} target="_blank" rel="noreferrer">
      Click to join
    </a>
  ) : (
    <button type="button" className={kit.quiet} onClick={() => onGo({ page: "account" })}>
      Add your Zoom link
    </button>
  );
}

/** Their SAT date while it is still to come. */
const satAhead = (sat: string | null | undefined) =>
  sat && Date.parse(`${sat.slice(0, 10)}T23:59:59Z`) > Date.now() ? sat.slice(0, 10) : null;

/** How long a weekly session runs, as it will be set (actionAddOwnSession). */
function weeklyName(weeks: number, ahead: string | null): string {
  return ahead && weeks < MOST_WEEKS ? "Every week until the SAT" : `Every week for ${weeks} weeks`;
}

export function AddSession({
  open,
  students,
  start,
  onGo,
  onClose,
  onAdded,
}: {
  open: boolean;
  students: readonly RosterStudent[];
  /** Who is chosen on arrival (clerk id), else nobody; with one student given, no choice is shown. */
  start?: string;
  onGo: Go;
  onClose: () => void;
  onAdded?: () => void;
}) {
  const off = planOff(useTutor());
  return (
    <Sheet open={open} title="Add a session" onClose={onClose}>
      {open && off && (
        <PlanOff
          onGo={(to) => {
            onClose();
            onGo(to);
          }}
          line="You can add sessions once it is."
        />
      )}
      {open && !off && (
        <Fields students={students} start={start} onClose={onClose} onAdded={onAdded} />
      )}
    </Sheet>
  );
}

function Fields({
  students,
  start,
  onClose,
  onAdded,
}: {
  students: readonly RosterStudent[];
  start?: string;
  onClose: () => void;
  /** Each time one is added. */
  onAdded?: () => void;
}) {
  const refresh = useQuietRefresh();
  const { sessions } = useTutor();
  const [who, setWho] = useState(start ?? (students.length === 1 ? students[0].clerkId : ""));
  /** Every week, or once, when the tutor has said which. */
  const [every, setEvery] = useState<boolean | null>(null);
  /** The first time free every week for this student, from `after` on. */
  const free = (
    minutes: number,
    clerkId: string,
    taken: readonly { start: string; end: string }[],
    after?: { day: string; time: string }
  ) => {
    const sat = satAhead(students.find((x) => x.clerkId === clerkId)?.testDate);
    const weeksFrom = (from: string) => (every === false ? 1 : weeksUntil(from, sat));
    return { ...freeTime(taken, { after, minutes, weeksFrom, zone: zoneHere() }), minutes };
  };
  const [opening] = useState(() => free(60, who, sessions));
  const [at, setAt] = useState(opening);
  const whoField = useRef<HTMLSelectElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Who has been given a session here, and what the last one was. */
  const [added, setAdded] = useState<string[]>([]);
  const [said, setSaid] = useState<string | null>(null);
  const news = useRef<HTMLDivElement>(null);
  const done = useRef<HTMLButtonElement>(null);
  // added: on to who the next one is for, with what was added in view however low the screen is
  useEffect(() => {
    if (!said) return;
    land(whoField.current ?? done.current);
    news.current?.scrollIntoView?.({ block: "nearest" });
    say(said);
  }, [said]);
  /** When those are, before the page is read again. */
  const mine = useRef<{ start: string; end: string }[]>([]);
  const student = students.find((x) => x.clerkId === who);
  const begins = startOf(at);
  const long = at.minutes * 60_000;
  // a day that has passed is written down once: the weeks after it are only added when asked for
  const repeat = every ?? !(begins && Date.parse(begins) + long <= Date.now());
  const ask = begins &&
    who && {
      studentClerkId: who,
      start: begins,
      picked: at.time,
      minutes: at.minutes,
      weekly: repeat,
      zone: zoneHere(),
    };
  const taken = useFits(ask ? { add: ask } : null);
  const save = async () => {
    if (!who) {
      land(whoField.current);
      return setError("Pick a student.");
    }
    if (!ask) return setError("Pick a day and a time.");
    setBusy(true);
    setError(null);
    const r = await actionAddOwnSession(ask).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError(r?.error ?? "The session wasn't saved. Check your connection.");
    refresh();
    onAdded?.();
    const row = weekly(begins, r.value, zoneHere(), at.time);
    const on = dateLong(begins);
    // the clocks can skip its hour on one of the nights: that one alone is at another time
    const odd = row.length > 1 ? row.find((x) => atOf(x).time !== at.time) : undefined;
    const usual = clock(row.find((x) => x !== odd) ?? begins);
    setSaid(
      `${student?.name ?? "Your student"}: ${r.value > 1 ? `${r.value} sessions, every ${on.split(",")[0]} from ${on.split(", ")[1]}` : on}, ${usual}.` +
        (odd
          ? ` The ${odd === row[0] ? "first" : `one on ${dateLong(odd).split(", ")[1]}`} is at ${clock(odd)}: the clocks change that night.`
          : "")
    );
    const given = [...added, who];
    setAdded(given);
    mine.current.push(
      ...row.map((start) => ({
        start,
        end: new Date(Date.parse(start) + long).toISOString(),
      }))
    );
    // on to the next student with nothing ahead, as soon after this one as the tutor is free
    const now = Date.now();
    const has = new Set(sessions.flatMap((x) => (Date.parse(x.end) > now ? [x.studentId] : [])));
    const from = students.findIndex((x) => x.clerkId === who);
    const next = [...students.slice(from + 1), ...students.slice(0, from)].find(
      (x) => !has.has(x.id) && !given.includes(x.clerkId)
    );
    if (next) setWho(next.clerkId);
    setAt(
      free(
        at.minutes,
        next?.clerkId ?? who,
        [...sessions, ...mine.current],
        atOf(new Date(Date.parse(begins) + long).toISOString())
      )
    );
  };
  const pick = (more: Partial<typeof at>) => {
    setError(null);
    setAt({ ...at, ...more });
  };
  const why = taken ?? error;
  const date = satAhead(student?.testDate);
  // one begun after it is set as with no date (weeksUntil)
  const sat = date && begins && begins.slice(0, 10) > date ? null : date;
  const weeks = weeksUntil(begins ?? new Date().toISOString(), sat);
  const repeats = weeklyName(weeks, sat);
  const over = begins
    ? weekly(begins, repeat ? weeks : 1, zoneHere(), at.time).filter(
        (x) => Date.parse(x) + long <= Date.now()
      ).length
    : 0;
  return (
    <div className={st.add}>
      {said && !why && (
        <div ref={news}>
          <Say tone="done">{said}</Say>
        </div>
      )}
      {students.length > 1 && (
        <label>
          Student
          <select
            ref={whoField}
            data-start
            value={who}
            onChange={(e) => {
              setError(null);
              setWho(e.target.value);
              // the time it opened on has to be free in every week until this one's SAT
              if (!who && at === opening)
                setAt(free(at.minutes, e.target.value, sessions, { day: at.day, time: at.time }));
            }}
          >
            {!who && (
              <option value="" disabled hidden>
                Choose a student
              </option>
            )}
            {students.map((x) => (
              <option key={x.clerkId} value={x.clerkId}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className={st.when}>
        <label>
          Day
          <input type="date" value={at.day} onChange={(e) => pick({ day: e.target.value })} />
        </label>
        <label>
          Starts
          <input type="time" value={at.time} onChange={(e) => pick({ time: e.target.value })} />
        </label>
        <label>
          Length
          <select value={at.minutes} onChange={(e) => pick({ minutes: Number(e.target.value) })}>
            {LENGTHS.map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={settings.settings}>
        <Row name={repeats}>
          <Toggle
            label={repeats}
            on={repeat}
            onChange={(on) => {
              setError(null);
              setEvery(on);
            }}
          />
        </Row>
      </div>
      {over > 0 && (
        <p className={day.when}>
          {over === 1 && !repeat
            ? "This one has passed. You'll write its status."
            : over === 1
              ? "The first has passed. You'll write its status."
              : `${over} of these have passed. You'll write a status for each.`}
        </p>
      )}
      <Hears
        student={begins && Date.parse(begins) > Date.now() ? student : undefined}
        what="added"
        before={`${student?.first ?? "Your student"} will see the session in Karman.`}
      />
      {why && <Say tone="problem">{why}</Say>}
      <button
        type="button"
        className={`${kit.go} ${s.wide}`}
        disabled={busy || taken !== null}
        onClick={() => void save()}
      >
        {busy ? "Adding" : "Add session"}
      </button>
      {said && (
        <button
          ref={done}
          type="button"
          className={`${kit.quiet} ${s.wide}`}
          disabled={busy}
          onClick={onClose}
        >
          Done
        </button>
      )}
    </div>
  );
}
