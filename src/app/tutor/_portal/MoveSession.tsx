"use client";

// Moving one of an outside tutor's own sessions, inside its sheet on Schedule: the new day and time, and
// whether the same session in the weeks after goes with it. A time the tutor teaches at already is refused, with
// the reason, as soon as it is picked (useFits.ts). The student sees the new time in Karman; nobody is written to.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Row, Say, Toggle } from "@/app/dashboard/student/_portal/settingsControls";
import settings from "@/app/dashboard/student/_portal/settings.module.css";
import kit from "@/components/portal-kit/kit.module.css";
import { startOf } from "@/lib/tutor-portal/code-status";
import { weeksBetween } from "@/lib/tutor-portal/own-session-days";
import type { TutorSession } from "@/lib/tutor-portal/types";
import { actionMoveOwnSession } from "./own-session-actions";
import s from "./schedule.module.css";
import st from "./statuses.module.css";
import { clock, dateLong, useTutor } from "./tutorData";
import { useFits, zoneHere } from "./useFits";

const two = (n: number) => String(n).padStart(2, "0");
/** A day as the date field has it. */
const dayOf = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

/** The same session, on other weeks. */
export const otherWeeks = (of: TutorSession, sessions: readonly TutorSession[]) =>
  sessions.filter(
    (x) =>
      x.kind === "own" &&
      x.id !== of.id &&
      x.studentId === of.studentId &&
      x.minutes === of.minutes &&
      weeksBetween(of.start, x.start, zoneHere()) !== null
  );

export function MoveSession({
  of,
  first,
  onKeep,
  onMoved,
}: {
  of: TutorSession;
  /** The student's first name. */
  first: string;
  onKeep: () => void;
  /** With the new time (ISO). */
  onMoved: (to: string) => void;
}) {
  const router = useRouter();
  const { sessions } = useTutor();
  const [at, setAt] = useState(() => {
    const d = new Date(of.start);
    return { day: dayOf(d), time: `${two(d.getHours())}:${two(d.getMinutes())}` };
  });
  const [following, setFollowing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Moved, while Zoom still says the old time. */
  const [late, setLate] = useState<string | null>(null);

  const weekly = otherWeeks(of, sessions).some((x) => x.start > of.start);
  const to = startOf({ ...at, minutes: of.minutes });
  const ask = to && {
    sessionId: of.id,
    from: new Date(of.start).toISOString(),
    start: to,
    following: weekly && following,
    zone: zoneHere(),
  };
  // nothing to say while it is still at its own time
  const taken = useFits(ask && ask.start !== ask.from ? { move: ask } : null);
  const why = taken ?? error;
  const pick = (more: Partial<typeof at>) => {
    setError(null);
    setAt({ ...at, ...more });
  };

  const move = async () => {
    if (!ask) return setError("Pick a day and a time.");
    setBusy(true);
    setError(null);
    const r = await actionMoveOwnSession(ask).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError(r?.error ?? "The session wasn't moved. Check your connection.");
    router.refresh();
    if (r.value.zoomLate) return setLate(ask.start);
    onMoved(ask.start);
  };

  if (late)
    return (
      <>
        <Say tone="done">
          Moved to {dateLong(late)}, {clock(late)}.
        </Say>
        <p className={s.when}>
          Zoom still shows the old time. The link to join is the same and still works.
        </p>
        <div className={s.ends}>
          <button type="button" className={kit.go} onClick={() => onMoved(late)}>
            Done
          </button>
        </div>
      </>
    );

  return (
    <div className={st.add}>
      <p className={s.when}>
        Now: {dateLong(of.start)}, {clock(of.start)} to {clock(of.end)}
      </p>
      <div className={st.when}>
        <label>
          New day
          <input
            type="date"
            min={dayOf(new Date())}
            value={at.day}
            onChange={(e) => pick({ day: e.target.value })}
          />
        </label>
        <label>
          New time
          <input type="time" value={at.time} onChange={(e) => pick({ time: e.target.value })} />
        </label>
      </div>
      {weekly && (
        <div className={settings.settings}>
          <Row name="Move the later weeks too">
            <Toggle
              label="Move the later weeks too"
              on={following}
              onChange={(on) => {
                setError(null);
                setFollowing(on);
              }}
            />
          </Row>
        </div>
      )}
      <p className={s.when}>
        {first} will see the new {weekly && following ? "times" : "time"} in Karman. We don&apos;t
        email students about it.
      </p>
      {why && <Say tone="problem">{why}</Say>}
      <div className={s.ends}>
        <button
          type="button"
          className={kit.go}
          disabled={busy || taken !== null}
          onClick={() => void move()}
        >
          {busy ? "Moving" : "Move session"}
        </button>
        <button type="button" className={kit.quiet} disabled={busy} onClick={onKeep}>
          Don&apos;t move it
        </button>
      </div>
    </div>
  );
}
