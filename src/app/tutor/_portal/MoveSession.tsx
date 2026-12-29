"use client";

// Moving one of an outside tutor's own sessions, inside its sheet on Schedule: the new day and time, and
// whether the same session in the weeks after goes with it. The student sees the new time in their portal;
// nobody is written to.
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

const two = (n: number) => String(n).padStart(2, "0");
/** A day as the date field has it. */
const dayOf = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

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

  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const weekly = sessions.some(
    (x) =>
      x.kind === "own" &&
      x.id !== of.id &&
      x.studentId === of.studentId &&
      x.minutes === of.minutes &&
      weeksBetween(of.start, x.start, zone) !== null
  );
  const to = startOf({ ...at, minutes: of.minutes });
  // two students at once is the tutor's to decide, so it is said, not stopped
  const also =
    to &&
    sessions.find(
      (x) =>
        x.studentId !== of.studentId &&
        Date.parse(x.start) < Date.parse(to) + of.minutes * 60_000 &&
        Date.parse(x.end) > Date.parse(to)
    );

  const move = async () => {
    if (!to) return setError("Pick a day and a time.");
    setBusy(true);
    setError(null);
    const r = await actionMoveOwnSession({
      sessionId: of.id,
      from: new Date(of.start).toISOString(),
      start: to,
      following: weekly && following,
    }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError(r?.error ?? "That didn't move. Check the connection.");
    router.refresh();
    if (r.value.zoomLate) return setLate(to);
    onMoved(to);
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
            onChange={(e) => setAt({ ...at, day: e.target.value })}
          />
        </label>
        <label>
          Starts
          <input
            type="time"
            value={at.time}
            onChange={(e) => setAt({ ...at, time: e.target.value })}
          />
        </label>
      </div>
      {weekly && (
        <div className={settings.settings}>
          <Row name="Move the weeks after too">
            <Toggle label="Move the weeks after too" on={following} onChange={setFollowing} />
          </Row>
        </div>
      )}
      {also && (
        <Say>
          You also have {also.who} at {clock(also.start)} that day.
        </Say>
      )}
      <p className={s.when}>{first} sees the new time in their portal. Tell them yourself.</p>
      {error && <Say tone="problem">{error}</Say>}
      <div className={s.ends}>
        <button type="button" className={kit.go} disabled={busy} onClick={() => void move()}>
          {busy ? "Moving" : "Move session"}
        </button>
        <button type="button" className={kit.quiet} disabled={busy} onClick={onKeep}>
          Keep the time
        </button>
      </div>
    </div>
  );
}
