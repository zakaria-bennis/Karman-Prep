"use client";

// The top of a student's page: the four things a tutor asks first. The score they are heading for and
// its two halves, their SAT date (which the tutor may change), how much they practiced, and the next
// session with the button to join it (OwnSession.tsx; an outside tutor sets their own).
import { useEffect, useState, type ReactNode } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { useCount } from "@/app/dashboard/student/_portal/scheduleMotion";
import { dayName, satChecklist } from "@/app/dashboard/student/_portal/settingsStore";
import { glass } from "@/components/portal-kit/kit";
import kit from "@/components/portal-kit/kit.module.css";
import type { StudentView } from "@/lib/tutor-portal/types";
import { Sheet } from "./Bits";
import { actionSaveStudentDates } from "./teach-actions";
import type { Go } from "./go";
import { say } from "./keptFocus";
import { JoinNext } from "./OwnSession";
import { StartZoom } from "./StartZoom";
import { dayAt, dayWord, daysFrom, hoursOf, useTutor } from "./tutorData";
import s from "./student.module.css";

/** A number that counts up to its place when the page opens. */
function Count({ to }: { to: number }) {
  const [on, setOn] = useState(0);
  useEffect(() => setOn(to), [to]);
  return <>{useCount(on, 0)}</>;
}

/** Eight weeks of practice, the last being this one. */
function Weeks({ minutes }: { minutes: number[] }) {
  const top = Math.max(...minutes, 1);
  return (
    <span
      className={s.weeks}
      role="img"
      aria-label={`Practice in the last eight weeks: ${minutes.map(hoursOf).join(", ")}`}
    >
      {minutes.map((m, i) => (
        <i
          key={i}
          data-now={i === minutes.length - 1 || undefined}
          style={{ height: `${Math.max(8, (m / top) * 100)}%` }}
        />
      ))}
    </span>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className={s.fact}>
      <h2>{name}</h2>
      {children}
    </div>
  );
}

function SatSheet({
  v,
  held,
  open,
  onClose,
  onSaved,
}: {
  v: StudentView;
  /** The dates as last saved, on this page or before it. */
  held: string[];
  open: boolean;
  onClose: () => void;
  onSaved: (chosen: string[]) => void;
}) {
  return (
    <Sheet open={open} title={`${v.first}'s SAT`} onClose={onClose}>
      {open && <SatDays v={v} held={held} onClose={onClose} onSaved={onSaved} />}
    </Sheet>
  );
}

function SatDays({
  v,
  held,
  onClose,
  onSaved,
}: {
  v: StudentView;
  held: string[];
  onClose: () => void;
  onSaved: (chosen: string[]) => void;
}) {
  const [chosen, setChosen] = useState(held);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = satChecklist(v.sat.offered, chosen);
  const save = async () => {
    setBusy(true);
    setError(null);
    const r = await actionSaveStudentDates({
      studentClerkId: v.clerkId,
      // a date on its own test day is kept by the server as it is
      dates: chosen.filter((d) => !list.fixed.has(d)),
    }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError(r?.error ?? "That didn't save. Try again.");
    onSaved(r.value.chosen);
    say("SAT dates saved.");
    onClose();
  };
  return (
    <>
      <p className={s.sheetLine}>
        Tick every date {v.first} plans to take. The first one is shown on this page, and {v.first}{" "}
        sees them in their portal.
        {v.track === "private" && " A later date keeps Pro open until then."}
      </p>
      <ul className={s.days}>
        {list.dates.map((day) => {
          const on = list.ticked.has(day);
          return (
            <li key={day}>
              <button
                type="button"
                aria-pressed={on}
                disabled={busy || list.fixed.has(day)}
                onClick={() => setChosen(on ? chosen.filter((d) => d !== day) : [...chosen, day])}
              >
                <i aria-hidden="true">
                  {on && (
                    <svg viewBox="0 0 24 24" width="18" height="18">
                      <path d="M5.500 12.500l4.500 4.500 8.500-10" />
                    </svg>
                  )}
                </i>
                <b>{dayName(day)}</b>
                {day === list.next && <em>Next</em>}
              </button>
            </li>
          );
        })}
      </ul>
      {error && <Say tone="problem">{error}</Say>}
      <button
        type="button"
        className={`${kit.go} ${s.wide}`}
        disabled={busy}
        onClick={() => void save()}
      >
        Save
      </button>
    </>
  );
}

export function StudentFacts({
  v,
  sat,
  onSat,
  onGo,
  onAdd,
}: {
  v: StudentView;
  /** The SAT dates they hold now. */
  sat: string[];
  onSat: (chosen: string[]) => void;
  onGo: Go;
  /** Opens Add a session: an outside tutor's only. */
  onAdd: () => void;
}) {
  const { readOnly } = useTutor();
  const [open, setOpen] = useState(false);
  const now = Date.now();
  const next = sat[0] ? `${sat[0]}T12:00:00` : null;
  const days = next ? daysFrom(next, now) : 0;
  const week = v.weeks.at(-1) ?? 0;
  /** The one that counts as next has begun, and isn't over. */
  const on = !!v.next && Date.parse(v.next.at) <= now;
  return (
    <section className={`${glass} ${s.facts}`} aria-label={`${v.first} at a glance`}>
      <Fact name="Predicted">
        {v.student.now > 0 ? (
          <>
            <b className={s.big}>
              <Count to={v.student.now} />
            </b>
            {v.exam && (
              <p>
                {v.exam.reading.score} Reading and Writing, {v.exam.math.score} Math
              </p>
            )}
          </>
        ) : (
          <>
            <b className={s.big}>None yet</b>
            <p>It shows after two exams.</p>
          </>
        )}
      </Fact>
      <Fact name="SAT">
        <b className={s.big}>
          {next
            ? new Date(next).toLocaleDateString("en-US", { month: "short", day: "numeric" })
            : "No date"}
        </b>
        <p>
          {next && (
            <span>{days <= 0 ? "Today" : `${days} ${days === 1 ? "day" : "days"} left`}</span>
          )}
          {!readOnly && (
            <button type="button" className={s.change} onClick={() => setOpen(true)}>
              {next ? "Change" : "Set a date"}
            </button>
          )}
        </p>
      </Fact>
      <Fact name="This week">
        <div className={s.practice}>
          <div>
            <b className={s.big}>{hoursOf(week)}</b>
            <p>of practice</p>
          </div>
          <Weeks minutes={v.weeks} />
        </div>
      </Fact>
      <Fact
        name={
          on
            ? "This session"
            : v.next || v.track === "code" || !v.last
              ? "Next session"
              : "Last session"
        }
      >
        <b className={s.big}>
          {on
            ? "Now"
            : v.next
              ? dayAt(v.next.at, now)
              : v.last && v.track !== "code"
                ? dayWord(v.last.at, now)
                : "None yet"}
        </b>
        {v.next || v.track === "code" ? (
          <div className={s.join}>
            {v.next ? (
              v.track === "private" ? (
                <StartZoom bookingId={v.next.id} quiet label="Click to join" />
              ) : (
                <JoinNext url={v.next.joinUrl} onGo={onGo} quiet />
              )
            ) : (
              !readOnly && (
                <button type="button" className={kit.quiet} onClick={onAdd}>
                  Add a session
                </button>
              )
            )}
          </div>
        ) : (
          <p>{v.last ? "Nothing booked since" : `${v.first} books it on your calendar.`}</p>
        )}
      </Fact>
      <SatSheet v={v} held={sat} open={open} onClose={() => setOpen(false)} onSaved={onSat} />
    </section>
  );
}
