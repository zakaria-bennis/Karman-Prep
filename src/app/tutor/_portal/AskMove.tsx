"use client";

// A Karman tutor asks an admin to move a Private session, inside its sheet on Schedule: only an admin moves one
// (founder, 2026-12-30). They pick the time they suggest; a time they teach at already is said before it is
// sent. The session stays where it is until they answer.
import { useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import kit from "@/components/portal-kit/kit.module.css";
import { startOf } from "@/lib/tutor-portal/code-status";
import type { TutorSession } from "@/lib/tutor-portal/types";
import { Says } from "./Bits";
import { actionAskToMove } from "./booking-actions";
import { atOf, NewTime, type At } from "./NewTime";
import s from "./schedule.module.css";
import st from "./statuses.module.css";
import { clock, dateLong, useTutor } from "./tutorData";
import { useQuietRefresh } from "./useQuietRefresh";

/** Where their ask stands, on the session's sheet. */
export const askedLine = ({ to, kept }: NonNullable<TutorSession["asked"]>) =>
  kept
    ? `An admin left it at this time. You asked for ${dateLong(to)}, ${clock(to)}.`
    : `You asked an admin to move it to ${dateLong(to)}, ${clock(to)}. It stays here until they do.`;

export function AskMove({
  of,
  first,
  onKeep,
  onAsked,
}: {
  of: TutorSession;
  /** The student's first name. */
  first: string;
  onKeep: () => void;
  /** With the time they suggest (ISO). */
  onAsked: (to: string) => void;
}) {
  const refresh = useQuietRefresh();
  const { sessions } = useTutor();
  const [at, setAt] = useState(() => atOf(of.asked && !of.asked.kept ? of.asked.to : of.start));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const to = startOf({ ...at, minutes: of.minutes });
  const end = to ? Date.parse(to) + of.minutes * 60_000 : 0;
  const clash = to
    ? sessions.find(
        (x) => x.id !== of.id && Date.parse(x.start) < end && Date.parse(x.end) > Date.parse(to)
      )
    : undefined;
  const why = clash
    ? `You teach ${clash.who} from ${clock(clash.start)} to ${clock(clash.end)} then. Pick another time.`
    : error;

  const send = async () => {
    if (!to) return setError("Pick a day and a time.");
    setBusy(true);
    setError(null);
    const r = await actionAskToMove({
      bookingId: of.id,
      from: new Date(of.start).toISOString(),
      to,
    }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError(r?.error ?? "That wasn't sent. Check your connection.");
    refresh();
    onAsked(to);
  };

  return (
    <div className={st.add}>
      <Says>{`Ask to move session with ${of.who}`}</Says>
      <p className={s.when}>
        Now: {dateLong(of.start)}, {clock(of.start)} to {clock(of.end)}
      </p>
      <NewTime
        at={at}
        onPick={(more: Partial<At>) => {
          setError(null);
          setAt({ ...at, ...more });
        }}
      />
      <p className={s.when}>
        An admin moves it, and then {first} and any connected parents get an email. Until then it
        stays where it is.
      </p>
      {why && <Say tone="problem">{why}</Say>}
      <div className={s.ends}>
        <button
          type="button"
          className={kit.go}
          disabled={busy || clash !== undefined}
          onClick={() => void send()}
        >
          {busy ? "Asking" : "Ask an admin"}
        </button>
        <button type="button" className={kit.quiet} disabled={busy} onClick={onKeep}>
          Go back
        </button>
      </div>
    </div>
  );
}
