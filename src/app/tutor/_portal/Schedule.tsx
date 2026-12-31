"use client";

// Schedule: the tutor's week, Sunday to Saturday, laid out as the week on the student's Homework is:
// one column a day, today lifted, each session tinted by its sort. Arrows step from week to week.
// Pressing a session opens what can be done about it: the student's page or the class, Zoom, a message, its
// status or its attendance once held, and canceling. A Karman tutor's students book the times open on
// their calendar, and the tutor asks Karman to move one (AskMove.tsx); an outside tutor adds and moves their own here (OwnSession.tsx, MoveSession.tsx). On a phone the days stack, and an
// empty day is left out.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { arrive } from "@/app/dashboard/student/_portal/homeworkMotion";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { notTaught } from "@/lib/attendance/rules";
import { glass } from "@/components/portal-kit/kit";
import kit from "@/components/portal-kit/kit.module.css";
import { noteDue } from "@/lib/tutor-portal/rules";
import type { TutorSession } from "@/lib/tutor-portal/types";
import { AttendSheet, type AttendClass } from "./AttendSheet";
import { Empty, Head, Sheet } from "./Bits";
import { AskMove, askedLine } from "./AskMove";
import { actionCancelSession } from "./booking-actions";
import { CalendarLine } from "./CalendarLine";
import { markDone } from "./doneToday";
import type { Go } from "./go";
import { Recording } from "@/app/dashboard/student/_portal/Recording";
import { Came } from "./Came";
import { Missed } from "./Missed";
import { MoveSession, otherWeeks } from "./MoveSession";
import { PlanOff, planOff } from "./PlanOff";
import { AddSession, JoinNext } from "./OwnSession";
import { actionCancelOwnSession } from "./own-session-actions";
import { StartZoom } from "./StartZoom";
import { DOOR_MS, clock, dateLong, useStudentById, useTutor } from "./tutorData";
import s from "./schedule.module.css";
import t from "./tutor.module.css";

/** As far as the sessions are read (src/lib/tutor-portal/load.ts): thirteen weeks back, four ahead. */
const FIRST = -13;
const LAST = 4;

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
  const [week, setWeek] = useState(0);
  const [open, setOpen] = useState<TutorSession | null>(null);
  const [attend, setAttend] = useState<AttendClass | null>(null);
  /** Canceled or marked on this page, before the next read. */
  const [gone, setGone] = useState<string[]>([]);
  const [taken, setTaken] = useState<string[]>([]);
  const body = useRef<HTMLDivElement>(null);
  const own = data.kind === "affiliate";
  const mayAdd = own && !data.readOnly && data.students.length > 0;
  const [adding, setAdding] = useState(false);
  /** Marked "didn't come" here (or that taken back), before the next read. */
  const [came, setCame] = useState<Record<string, boolean>>({});
  // on a phone the days stack, and today can be screens down: the page opens on it
  useEffect(() => {
    if (!mounted || !window.matchMedia?.("(max-width: 959px)").matches) return;
    const id = requestAnimationFrame(() =>
      body.current?.querySelector("[data-today]")?.scrollIntoView({ block: "start" })
    );
    return () => cancelAnimationFrame(id);
  }, [mounted]);
  if (!mounted)
    return (
      <div className={t.page}>
        <Head title="Schedule" />
        <section className={`${glass} ${s.board} ${s.blank}`} aria-busy="true" />
      </div>
    );
  const now = Date.now();
  const sunday = new Date(now);
  sunday.setHours(0, 0, 0, 0);
  sunday.setDate(sunday.getDate() - sunday.getDay() + week * 7);
  // by the calendar, not by adding hours: a day is 23 or 25 hours long twice a year
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(sunday);
    d.setDate(d.getDate() + i);
    return d;
  });
  const today = new Date(now).toDateString();
  const on = (d: Date) =>
    data.sessions
      .filter((x) => !gone.includes(x.id) && new Date(x.start).toDateString() === d.toDateString())
      .map((x) => (x.id in came ? { ...x, status: came[x.id] ? "scheduled" : "no_show" } : x));
  const all = days.flatMap(on);
  const hours = Math.round((all.reduce((n, x) => n + x.minutes, 0) / 60) * 10) / 10;
  const sizeOf = (x: TutorSession) =>
    data.classes.find((c) => c.id === x.cohortId)?.memberIds.length ?? 0;
  const wants = (x: TutorSession): Wants => {
    if (x.kind === "class")
      return Date.parse(x.start) <= now && !x.marked && !taken.includes(x.id) && sizeOf(x) > 0
        ? "attendance"
        : null;
    const left = notTaught(x.status) ? null : noteDue(x.end, x.noteSent, now);
    return left !== null && left > -7 * 86_400_000 ? "status" : null;
  };
  const short = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const step = (by: 1 | -1) => {
    setWeek(week + by);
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
            disabled={week >= LAST}
            onClick={() => step(1)}
          >
            <Arrow />
          </button>
          {all.length > 0 && (
            <p>
              {all.length} {all.length === 1 ? "session" : "sessions"}, {hours}{" "}
              {hours === 1 ? "hour" : "hours"}
            </p>
          )}
          {week !== 0 && (
            <button
              type="button"
              className={`${kit.quiet} ${s.back}`}
              onClick={() => {
                const by = week > 0 ? -1 : 1;
                setWeek(0);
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
        {all.length === 0 && (
          <Empty
            title={week === 0 ? "Nothing booked this week" : "Nothing booked"}
            line={
              own
                ? "Sessions you add show here, and in your student's portal."
                : "Students book the times open on your calendar, and they show here."
            }
          />
        )}
        {own && <CalendarLine onGo={onGo} />}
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
              setAttend({
                id: open.id,
                start: open.start,
                name: open.who,
                members: data.students.filter((st) =>
                  data.classes.find((c) => c.id === open.cohortId)?.memberIds.includes(st.id)
                ),
              });
            }}
            onMissed={(missed) => setCame((was) => ({ ...was, [open.id]: !missed }))}
            onClose={() => setOpen(null)}
            onCanceled={() => {
              setGone((was) => [...was, open.id]);
              setOpen(null);
            }}
            onMoved={(to) => {
              setOpen(null);
              // to the week it is in now, so the tutor sees it there
              const there = new Date(to);
              there.setHours(0, 0, 0, 0);
              there.setDate(there.getDate() - there.getDay());
              const by = Math.round((there.getTime() - sunday.getTime()) / (7 * 86_400_000));
              if (by !== 0 && week + by <= LAST) {
                setWeek(week + by);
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
  onCanceled: () => void;
  /** With its new time (ISO). */
  onMoved: (to: string) => void;
}) {
  const data = useTutor();
  const { readOnly, sessions } = data;
  const student = useStudentById()(of.studentId);
  const [sure, setSure] = useState(false);
  const [moving, setMoving] = useState(false);
  /** What they asked Karman, once asked here too. */
  const [asked, setAsked] = useState(of.asked);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const over = Date.parse(of.end) <= now;
  const door = !over && Date.parse(of.start) - now < DOOR_MS;
  const ahead = Date.parse(of.start) > now;

  const cancel = async () => {
    setBusy(true);
    setError(null);
    const r = await (
      of.kind === "own"
        ? actionCancelOwnSession({ sessionId: of.id })
        : actionCancelSession({ bookingId: of.id })
    ).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError(r?.error ?? "That didn't cancel. Check the connection.");
    onCanceled();
  };

  if (missing)
    return (
      <Missed
        of={of}
        first={student?.first ?? of.who}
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
        <p className={s.when}>
          {of.kind === "own"
            ? `This takes the session off your Schedule, and ${student?.first ?? of.who} will no longer see it in Karman.${otherWeeks(of, sessions).length > 0 ? " Your other weeks together stay." : ""} We don't email students about it.`
            : `${student?.first ?? of.who} and their parents get an email, and the hours go back to them. They book a new time on your calendar.`}
        </p>
        {error && <Say tone="problem">{error}</Say>}
        <div className={s.ends}>
          <button
            type="button"
            className={kit.danger}
            disabled={busy}
            onClick={() => void cancel()}
          >
            Cancel session
          </button>
          <button
            type="button"
            className={kit.quiet}
            disabled={busy}
            onClick={() => setSure(false)}
          >
            Keep session
          </button>
        </div>
      </>
    );

  const zoom: ReactNode = over ? null : of.kind === "private" ? (
    <StartZoom key="zoom" bookingId={of.id} quiet={!door} />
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
      <p className={s.when}>
        {dateLong(of.start)}, {clock(of.start)} to {clock(of.end)}
      </p>
      {of.kind === "private" && over && <Came of={of} first={student?.first ?? of.who} />}
      {of.recording && <Recording of={of.recording} name={`${of.who}, ${dateLong(of.start)}`} />}
      {asked && ahead && (
        <p className={s.when} role="status">
          {askedLine(asked)}
        </p>
      )}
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
        {of.kind === "own" && !ahead && !of.noteSent && !readOnly && (
          <button type="button" className={kit.quiet} onClick={() => setMissing(true)}>
            {of.status === "no_show" ? "They did come" : `${student?.first ?? of.who} didn't come`}
          </button>
        )}
        {of.kind !== "class" && ahead && of.status === "scheduled" && !of.noteSent && !readOnly && (
          <button type="button" className={kit.quiet} onClick={() => setMoving(true)}>
            {of.kind === "own" ? "Move session" : asked ? "Ask for another time" : "Ask to move"}
          </button>
        )}
        {of.kind !== "class" &&
          (ahead || of.kind === "own") &&
          of.status === "scheduled" &&
          !of.noteSent &&
          !readOnly && (
            <button type="button" className={kit.quiet} onClick={() => setSure(true)}>
              Cancel session
            </button>
          )}
      </div>
    </>
  );
}
