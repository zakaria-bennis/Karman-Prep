"use client";

// Moving one of an outside tutor's own sessions, inside its sheet on Schedule: the new day and time, and
// whether the same session in the weeks after goes with it. A time the tutor teaches at already is refused, with
// the reason, as soon as it is picked (useFits.ts). The family is emailed at once (founder, 2026-12-30), and the
// tutor is told who will be and then who was, so nobody is left thinking someone knows.
import { useEffect, useState } from "react";
import { Row, Say, Toggle } from "@/app/dashboard/student/_portal/settingsControls";
import settings from "@/app/dashboard/student/_portal/settings.module.css";
import kit from "@/components/portal-kit/kit.module.css";
import { startOf } from "@/lib/tutor-portal/code-status";
import { weeksBetween } from "@/lib/tutor-portal/own-session-days";
import { CHANGED, NOT_FOUND } from "@/lib/tutor-portal/own-session-words";
import type { Told } from "@/lib/tutor-portal/own-session-told";
import type { TutorSession } from "@/lib/tutor-portal/types";
import { Says } from "./Bits";
import { actionMoveOwnSession } from "./own-session-actions";
import { Hears } from "./Hears";
import { say } from "./keptFocus";
import { atOf, NewTime } from "./NewTime";
import s from "./schedule.module.css";
import st from "./statuses.module.css";
import { clock, dateLong, useStudentById, useTutor } from "./tutorData";
import { useFits, zoneHere } from "./useFits";
import { useQuietRefresh } from "./useQuietRefresh";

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

/** What was moved: this one, and how many of the weeks after it. */
const movedLine = (to: string, moved: number) =>
  `Moved to ${dateLong(to)}, ${clock(to)}.` +
  (moved > 1 ? ` ${moved - 1} later ${moved === 2 ? "week" : "weeks"} moved too.` : "");

/** Who has the new time, and who the tutor still has to tell. */
export function toldLine({ student, parents }: Told, first: string): string {
  if (student && parents === "sent") return `${first} and the parents were emailed.`;
  const them = student ? `${first} was emailed.` : `The email to ${first} didn't go out.`;
  if (parents === "sent") return `${them} The parents were emailed. Tell ${first} yourself.`;
  const why =
    parents === "none"
      ? "No parents' email is saved for them"
      : "The email to the parents didn't go out";
  return `${them} ${why}, so tell ${student ? "the parents" : "them all"} yourself.`;
}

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
  const refresh = useQuietRefresh();
  const { sessions } = useTutor();
  const student = useStudentById()(of.studentId);
  const [at, setAt] = useState(() => atOf(of.start));
  const [following, setFollowing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Moved: to when, in words, who was told, and whether Zoom still says the old time. */
  const [moved, setMoved] = useState<{
    to: string;
    line: string;
    told: Told;
    zoomLate: boolean;
  } | null>(null);

  const weekly = otherWeeks(of, sessions).some((x) => x.start > of.start);
  const to = startOf({ ...at, minutes: of.minutes });
  const ask = to && {
    sessionId: of.id,
    from: new Date(of.start).toISOString(),
    start: to,
    picked: at.time,
    following: weekly && following,
    zone: zoneHere(),
  };
  // nothing to say while it is still at its own time
  const taken = useFits(ask && ask.start !== ask.from ? { move: ask } : null);
  const why = taken ?? error;
  // changed on another page: the sessions are read again
  const stale = taken === NOT_FOUND || taken === CHANGED;
  useEffect(() => {
    if (stale) refresh();
  }, [stale, refresh]);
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
    if (!r?.ok) {
      if (r) refresh();
      return setError(r?.error ?? "The session wasn't moved. Check your connection.");
    }
    refresh();
    const line = movedLine(ask.start, r.value.moved);
    say(line);
    setMoved({ to: ask.start, line, told: r.value.told, zoomLate: r.value.zoomLate });
  };

  if (moved)
    return (
      <>
        <Say tone="done">{moved.line}</Say>
        <p className={s.when}>{toldLine(moved.told, first)}</p>
        {moved.zoomLate && (
          <p className={s.when}>
            Zoom still shows the old time. The link to join is the same and still works.
          </p>
        )}
        <div className={s.ends}>
          <button type="button" className={kit.go} onClick={() => onMoved(moved.to)}>
            Done
          </button>
        </div>
      </>
    );

  return (
    <div className={st.add}>
      <Says>{`Move session with ${of.who}`}</Says>
      <p className={s.when}>
        Now: {dateLong(of.start)}, {clock(of.start)} to {clock(of.end)}
      </p>
      <NewTime at={at} onPick={pick} />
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
      <Hears student={student} what="moved" />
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
