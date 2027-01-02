"use client";

// Schedule: the tutor's week, Sunday to Saturday, laid out as the week on the student's Homework is:
// one column a day, today lifted, each session tinted by its sort. Arrows step from week to week.
// Pressing a session opens what can be done about it: the student's page or the class, Zoom, a message, its
// status or its attendance once held, and canceling. A Karman tutor's students book the times open on
// their calendar, and the tutor asks an admin to move one (AskMove.tsx); an outside tutor adds and moves their own here (OwnSession.tsx, MoveSession.tsx). On a phone the days stack, and an
// empty day is left out.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { arrive } from "@/app/dashboard/student/_portal/homeworkMotion";
import { Row, Say, Toggle } from "@/app/dashboard/student/_portal/settingsControls";
import settings from "@/app/dashboard/student/_portal/settings.module.css";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { glass } from "@/components/portal-kit/kit";
import kit from "@/components/portal-kit/kit.module.css";
import { statusLeft } from "@/lib/tutor-portal/rules";
import type { TutorSession } from "@/lib/tutor-portal/types";
import { AttendSheet, type AttendClass } from "./AttendSheet";
import { Empty, Head, Sheet } from "./Bits";
import { AskMove, askedLine } from "./AskMove";
import { actionCancelSession, actionTakeBackAsk } from "./booking-actions";
import { CalendarLine } from "./CalendarLine";
import { markDone } from "./doneToday";
import type { Go } from "./go";
import { say } from "./keptFocus";
import { Recording } from "@/app/dashboard/student/_portal/Recording";
import { Came } from "./Came";
import { Hears } from "./Hears";
import { Missed, When } from "./Missed";
import { MoveSession, otherWeeks } from "./MoveSession";
import { PlanOff, planOff } from "./PlanOff";
import { AddSession, JoinNext } from "./OwnSession";
import { actionCancelOwnSession } from "./own-session-actions";
import { StartZoom } from "./StartZoom";
import { remembered } from "./statusMemory";
import { useQuietRefresh } from "./useQuietRefresh";
import { useStillHeld } from "./useStillHeld";
import { useWhen } from "./useWhen";
import { DOOR_MS, dateLong, hoursOf, useStudentById, useTutor } from "./tutorData";
import { zoneHere } from "./useFits";
import s from "./schedule.module.css";
import t from "./tutor.module.css";

/** As far as the sessions are read (src/lib/tutor-portal/load.ts): thirteen weeks back and four ahead, or, for an
 *  outside tutor, to the last session they set. */
const FIRST = -13;
const AHEAD = 4;

/** On a phone: the menu at the foot of the screen, and room over it for today's first session (px). */
const IN_VIEW = 220;

/** The Sunday a day's week begins on. */
const sundayOf = (at: number | string) => {
  const d = new Date(at);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - d.getDay());
  return d;
};
/** How many weeks after the week of `from` this is. Rounded: a week is an hour off when the clocks change. */
const weeksFrom = (from: number, at: string) =>
  Math.round((sundayOf(at).getTime() - sundayOf(from).getTime()) / (7 * 86_400_000));

/** The week this opens on: this one, or after Back the one it was left at, which its place in the browser's history
 *  keeps. */
const keptWeek = () => {
  const at =
    typeof window === "undefined"
      ? null
      : (window.history.state as { kpWeek?: string } | null)?.kpWeek;
  return at ? weeksFrom(Date.now(), at) : 0;
};

const Arrow = ({ back }: { back?: boolean }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path d={back ? "M14.500 6.500L9 12l5.500 5.500" : "M9.500 6.500L15 12l-5.500 5.500"} />
  </svg>
);

/** What a session is waiting for, if anything. */
type Wants = "status" | "attendance" | null;

export default function Schedule({ onGo }: { onGo: Go }) {
  const data = useTutor();
  const mounted = useMounted();
  const { known, own, clock } = useWhen();
  const [left, setWeek] = useState(keptWeek);
  // the browser alone knows the week it was left at
  const week = mounted ? left : 0;
  const turnTo = (to: number) => {
    setWeek(to);
    const at = sundayOf(Date.now());
    at.setDate(at.getDate() + to * 7);
    window.history.replaceState({ ...window.history.state, kpWeek: at.toISOString() }, "");
  };
  const [open, setOpen] = useState<TutorSession | null>(null);
  const [attend, setAttend] = useState<AttendClass | null>(null);
  /** Canceled or marked on this page, before the next read. */
  const [gone, setGone] = useState<string[]>([]);
  const [taken, setTaken] = useState<string[]>([]);
  const body = useRef<HTMLDivElement>(null);
  const outside = data.kind === "affiliate";
  const off = planOff(data);
  const mayAdd = outside && !off && !data.readOnly && data.students.length > 0;
  const [adding, setAdding] = useState(false);
  /** Marked "didn't come" here (or that taken back), before the next read. */
  const [came, setCame] = useState<Record<string, boolean>>({});
  // on a phone the days stack, and today can be screens down: then the page opens on it. A week whose today is
  // already in view stays where it is, with the page's name over it
  useEffect(() => {
    if (!mounted || !window.matchMedia?.("(max-width: 959px)").matches) return;
    const id = requestAnimationFrame(() => {
      const today = body.current?.querySelector("[data-today]");
      const clear = window.innerHeight - IN_VIEW;
      if (today && today.getBoundingClientRect().top > clear)
        today.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(id);
  }, [mounted]);
  if (!known)
    return (
      <div className={t.page}>
        <Head title="Schedule" />
        <section className={`${glass} ${s.board} ${s.blank}`} aria-busy="true" />
      </div>
    );
  const now = mounted ? Date.now() : Date.parse(data.now);
  // the days are laid out by the tutor's own clock (useWhen.ts)
  const here = Date.parse(own(new Date(now).toISOString()));
  const sunday = sundayOf(here);
  sunday.setDate(sunday.getDate() + week * 7);
  const last = data.sessions.reduce(
    (n, x) => (gone.includes(x.id) ? n : Math.max(n, weeksFrom(here, own(x.start)))),
    AHEAD
  );
  // by the calendar, not by adding hours: a day is 23 or 25 hours long twice a year
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(sunday);
    d.setDate(d.getDate() + i);
    return d;
  });
  const today = new Date(here).toDateString();
  const on = (d: Date) =>
    data.sessions
      .filter(
        (x) => !gone.includes(x.id) && new Date(own(x.start)).toDateString() === d.toDateString()
      )
      .map((x) => (x.id in came ? { ...x, status: came[x.id] ? "scheduled" : "no_show" } : x));
  const all = days.flatMap(on);
  const minutes = all.reduce((n, x) => n + x.minutes, 0);
  const hours =
    minutes % 60 ? hoursOf(minutes) : `${minutes / 60} ${minutes === 60 ? "hour" : "hours"}`;
  const wants = (x: TutorSession): Wants => {
    if (x.kind === "class")
      return Date.parse(x.start) <= now && !x.marked && !taken.includes(x.id) ? "attendance" : null;
    // none can be written while the plan is off
    return !off && statusLeft(x, now) !== null ? "status" : null;
  };
  const short = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const step = (by: 1 | -1) => {
    turnTo(week + by);
    requestAnimationFrame(() => arrive(body.current, by));
  };

  return (
    <div className={t.page}>
      <Head title="Schedule">
        {mayAdd && (
          <button type="button" className={kit.go} onClick={() => setAdding(true)}>
            Add a session
          </button>
        )}
      </Head>
      {off && (
        <section className={t.glass}>
          <PlanOff onGo={onGo} line="You can add sessions once it is." />
        </section>
      )}
      <section className={`${glass} ${s.board}`} aria-label="Week">
        <header>
          <button
            type="button"
            className={s.arrow}
            aria-label="The week before"
            disabled={week <= FIRST}
            onClick={() => step(-1)}
          >
            <Arrow back />
          </button>
          <h2 aria-live="polite">
            {short(days[0])} to {short(days[6])}
          </h2>
          <button
            type="button"
            className={s.arrow}
            aria-label="The week after"
            disabled={week >= last}
            onClick={() => step(1)}
          >
            <Arrow />
          </button>
          {all.length > 0 && (
            <p>
              {all.length} {all.length === 1 ? "session" : "sessions"}, {hours}
            </p>
          )}
          {week !== 0 && (
            <button
              type="button"
              className={`${kit.quiet} ${s.back}`}
              onClick={() => {
                const by = week > 0 ? -1 : 1;
                turnTo(0);
                requestAnimationFrame(() => arrive(body.current, by));
              }}
            >
              This week
            </button>
          )}
        </header>
        <div ref={body} className={s.week} data-empty={all.length === 0 || undefined}>
          {days.map((d) => {
            const mine = on(d);
            return (
              <section
                key={d.toDateString()}
                className={s.day}
                data-in
                data-today={d.toDateString() === today || undefined}
                data-none={mine.length === 0 || undefined}
                aria-label={d.toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
              >
                <h3>
                  {d.toDateString() === today
                    ? "Today"
                    : d.toLocaleDateString("en-US", { weekday: "short" })}
                  <span>{d.getDate()}</span>
                </h3>
                {mine.map((x) => {
                  const need = wants(x);
                  const past = Date.parse(x.end) <= now;
                  return (
                    <button
                      key={x.id}
                      type="button"
                      className={s.slot}
                      data-kind={x.kind}
                      data-past={(past && !need) || undefined}
                      onClick={() => setOpen(x)}
                    >
                      <small>{clock(x.start)}</small>
                      <b>{x.who}</b>
                      {need && <em>{need === "status" ? "Status owed" : "Take attendance"}</em>}
                      {!need && x.status === "no_show" && <em>Didn&apos;t come</em>}
                      {x.status === "not_held" && <em>Not held</em>}
                    </button>
                  );
                })}
              </section>
            );
          })}
        </div>
        {all.length === 0 && outside && !off && data.students.length === 0 ? (
          <Empty
            title="No students yet"
            line="Once a student is on your code, you can add sessions with them here."
          >
            <button type="button" className={kit.go} onClick={() => onGo({ page: "code" })}>
              Share your code
            </button>
          </Empty>
        ) : all.length === 0 ? (
          <Empty
            title={week === 0 ? "Nothing booked this week" : "Nothing booked"}
            line={
              outside
                ? "Sessions you add show here, and in your student's portal."
                : "Students book the times open on your calendar, and they show here."
            }
          />
        ) : null}
        {outside && <CalendarLine onGo={onGo} />}
      </section>
      <Sheet open={open !== null} title={open?.who ?? "Session"} onClose={() => setOpen(null)}>
        {open && (
          <Session
            key={open.id}
            of={open}
            wants={wants(open)}
            now={now}
            onGo={onGo}
            onAttend={() => {
              setOpen(null);
              setAttend(open);
            }}
            onMissed={(missed) => setCame((was) => ({ ...was, [open.id]: !missed }))}
            onClose={() => setOpen(null)}
            onCanceled={(ids) => {
              setGone((was) => [...was, ...ids]);
              setOpen(null);
            }}
            onMoved={(to) => {
              setOpen(null);
              // to the week it is in now, so the tutor sees it there
              const there = weeksFrom(now, to);
              const by = there - week;
              if (by !== 0) {
                turnTo(there);
                requestAnimationFrame(() => arrive(body.current, by > 0 ? 1 : -1));
              }
            }}
          />
        )}
      </Sheet>
      <AddSession
        open={adding}
        students={data.students}
        onGo={onGo}
        onClose={() => setAdding(false)}
      />
      <AttendSheet
        of={attend}
        readOnly={data.readOnly}
        onClose={() => setAttend(null)}
        onSaved={() => {
          if (!attend) return;
          setTaken((was) => [...was, attend.id]);
          markDone({ id: `attend ${attend.id}`, kind: "attend" });
        }}
      />
    </div>
  );
}

function Session({
  of,
  wants,
  now,
  onGo,
  onAttend,
  onMissed,
  onClose,
  onCanceled,
  onMoved,
}: {
  of: TutorSession;
  wants: Wants;
  now: number;
  onGo: Go;
  onAttend: () => void;
  /** The student didn't come, or (false) did after all. */
  onMissed: (missed: boolean) => void;
  onClose: () => void;
  /** With the sessions that are off. */
  onCanceled: (ids: string[]) => void;
  /** With its new time (ISO). */
  onMoved: (to: string) => void;
}) {
  const data = useTutor();
  const { readOnly, sessions } = data;
  const student = useStudentById()(of.studentId);
  const refresh = useQuietRefresh();
  const [sure, setSure] = useState(false);
  /** The weeks after it are canceled too. */
  const [following, setFollowing] = useState(false);
  const [moving, setMoving] = useState(false);
  /** What they asked an admin, once asked here too. */
  const [asked, setAsked] = useState(of.asked);
  const [missing, setMissing] = useState(false);
  // sent from this page a moment ago, before the sessions are read again
  const sent = of.noteSent || !!remembered(of.id)?.went;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const over = Date.parse(of.end) <= now;
  const held = useStillHeld([of], now).length > 0;
  const door = !over && Date.parse(of.start) - now < DOOR_MS;
  const ahead = Date.parse(of.start) > now;
  /** Its tutor ended it, and the time it was booked for is not past: Start makes it stand again. */
  const back =
    of.kind === "private" &&
    over &&
    of.status === "scheduled" &&
    Date.parse(of.start) + of.minutes * 60_000 > now;

  const others = sure && of.kind === "own" ? otherWeeks(of, sessions) : [];
  // the weeks after one already held may have been held too: they are canceled from one still ahead
  const later = ahead ? others.filter((x) => x.start > of.start && !x.noteSent).length : 0;
  const all = following && later > 0;

  const cancel = async () => {
    setBusy(true);
    setError(null);
    const r = await (
      of.kind === "own"
        ? actionCancelOwnSession({
            sessionId: of.id,
            from: new Date(of.start).toISOString(),
            count: all ? later + 1 : 1,
            following: all,
            zone: zoneHere(),
          })
        : actionCancelSession({ bookingId: of.id })
    ).catch(() => null);
    setBusy(false);
    if (!r?.ok) {
      // it may have been changed on another page, so the sessions are read again
      if (r) refresh();
      return setError(r?.error ?? "That didn't cancel. Check the connection.");
    }
    const gone = r.value ?? [of.id];
    say(gone.length === 1 ? "Session canceled." : `${gone.length} sessions canceled.`);
    onCanceled(gone);
  };

  const takeBack = async (to: string) => {
    setBusy(true);
    setError(null);
    const r = await actionTakeBackAsk({ bookingId: of.id, to }).catch(() => null);
    setBusy(false);
    if (r) refresh();
    if (!r?.ok) return setError(r?.error ?? "That wasn't taken back. Check the connection.");
    setAsked(undefined);
    if (r.value === "already") setError("You already took this back.");
  };

  if (missing)
    return (
      <Missed
        of={of}
        student={{ clerkId: student?.clerkId ?? "", first: student?.first ?? of.who }}
        onSaved={onMissed}
        onKeep={() => setMissing(false)}
        onDone={onClose}
      />
    );
  if (moving && of.kind === "private")
    return (
      <AskMove
        of={{ ...of, asked }}
        first={student?.first ?? of.who}
        onKeep={() => setMoving(false)}
        onAsked={(to) => {
          setAsked({ to, kept: false });
          setMoving(false);
        }}
      />
    );
  if (moving && planOff(data))
    return <PlanOff onGo={onGo} line="You can move sessions once it is." />;
  if (moving)
    return (
      <MoveSession
        of={of}
        first={student?.first ?? of.who}
        onKeep={() => setMoving(false)}
        onMoved={onMoved}
      />
    );
  if (sure)
    return (
      <>
        <When of={of} />
        {of.kind === "own" ? (
          <>
            {later > 0 && (
              <div className={settings.settings}>
                <Row name="Cancel the later weeks too">
                  <Toggle
                    label="Cancel the later weeks too"
                    on={following}
                    onChange={setFollowing}
                  />
                </Row>
              </div>
            )}
            <Hears
              student={student}
              // nobody is written to about one that has begun
              what={ahead ? "canceled" : null}
              before={`This takes ${all ? `this session and the ${later === 1 ? "week" : `${later} weeks`} after it` : "the session"} off your Schedule, and ${student?.first ?? of.who} will no longer see ${all ? "them" : "it"} in Karman.${others.length > 0 && !all ? " Your other weeks together stay." : ""}`}
            />
          </>
        ) : (
          <p className={s.when}>
            {student?.first ?? of.who} and any connected parents get an email, and the hours go back
            to them.{" "}
            {data.setup?.calendar === false
              ? "They can book a new time once your calendar is connected."
              : "They book a new time on your calendar."}
          </p>
        )}
        {error && <Say tone="problem">{error}</Say>}
        <div className={s.ends}>
          <button
            type="button"
            className={kit.danger}
            disabled={busy}
            onClick={() => void cancel()}
          >
            {all ? `Cancel ${later + 1} sessions` : "Cancel session"}
          </button>
          <button
            type="button"
            className={kit.quiet}
            disabled={busy}
            onClick={() => setSure(false)}
          >
            {all ? "Keep them" : "Keep session"}
          </button>
        </div>
      </>
    );

  const zoom: ReactNode =
    over && !held && !back ? null : of.kind === "private" ? (
      <StartZoom key="zoom" bookingId={of.id} quiet={!door} onStart={back ? refresh : undefined} />
    ) : of.kind === "own" ? (
      <JoinNext key="zoom" url={of.joinUrl} onGo={onGo} quiet={!door} />
    ) : of.joinUrl ? (
      <a
        key="zoom"
        className={door ? kit.go : kit.quiet}
        href={of.joinUrl}
        target="_blank"
        rel="noreferrer"
      >
        Start on Zoom
      </a>
    ) : null;
  const main = door || wants ? kit.quiet : kit.go;
  return (
    <>
      <When of={of} />
      {of.kind === "private" && over && <Came of={of} first={student?.first ?? of.who} />}
      {of.recording && <Recording of={of.recording} name={`${of.who}, ${dateLong(of.start)}`} />}
      {asked && ahead && (
        <p className={s.when} role="status">
          {askedLine(asked)}
        </p>
      )}
      {error && <Say tone="problem">{error}</Say>}
      <div className={s.ends}>
        {wants === "status" && (
          <button
            type="button"
            className={kit.go}
            onClick={() =>
              onGo(
                of.kind === "own"
                  ? { page: "statuses", status: of.id }
                  : { page: "chat", view: "statuses", status: of.id }
              )
            }
          >
            Write status
          </button>
        )}
        {wants === "attendance" && (
          <button type="button" className={door ? kit.quiet : kit.go} onClick={onAttend}>
            Take attendance
          </button>
        )}
        {door && zoom}
        {of.kind === "class" && of.cohortId ? (
          <button type="button" className={main} onClick={() => onGo({ class: of.cohortId! })}>
            Open class
          </button>
        ) : student ? (
          <button type="button" className={main} onClick={() => onGo({ student: student.clerkId })}>
            Open {student.first}&apos;s page
          </button>
        ) : null}
        {!door && zoom}
        {of.kind === "private" && student && (
          <button
            type="button"
            className={kit.quiet}
            onClick={() => onGo({ page: "chat", chatWith: student.clerkId })}
          >
            Message
          </button>
        )}
        {/* an outside tutor's own session; a Karman one is read from Zoom (lib/attendance) */}
        {of.kind === "own" && !ahead && (of.status === "no_show" || !sent) && !readOnly && (
          <button type="button" className={kit.quiet} onClick={() => setMissing(true)}>
            {of.status === "no_show" ? "They did come" : `${student?.first ?? of.who} didn't come`}
          </button>
        )}
        {of.kind !== "class" && ahead && of.status === "scheduled" && !of.noteSent && !readOnly && (
          <button
            type="button"
            className={kit.quiet}
            onClick={() => {
              setError(null);
              setMoving(true);
            }}
          >
            {of.kind === "own" ? "Move session" : asked ? "Ask for another time" : "Ask to move"}
          </button>
        )}
        {asked && !asked.kept && ahead && !readOnly && (
          <button
            type="button"
            className={kit.quiet}
            disabled={busy}
            onClick={() => void takeBack(asked.to)}
          >
            Take it back
          </button>
        )}
        {of.kind !== "class" &&
          (ahead || of.kind === "own") &&
          of.status === "scheduled" &&
          !of.noteSent &&
          !readOnly && (
            <button
              type="button"
              className={kit.quiet}
              onClick={() => {
                setError(null);
                setSure(true);
              }}
            >
              Cancel session
            </button>
          )}
      </div>
    </>
  );
}
