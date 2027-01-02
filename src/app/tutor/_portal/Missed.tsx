"use client";

// "Didn't come", for an outside tutor's own session: from the Schedule and from its status. It is only marked, so
// no status is asked for, and can be taken back at once. A Karman session is read from Zoom (lib/attendance).
import { useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import kit from "@/components/portal-kit/kit.module.css";
import type { TutorSession } from "@/lib/tutor-portal/types";
import { Says } from "./Bits";
import { markDone, unmarkDone } from "./doneToday";
import { Hears } from "./Hears";
import { actionOwnNoShow } from "./own-session-actions";
import s from "./schedule.module.css";
import { clock, dateLong } from "./tutorData";
import { useQuietRefresh } from "./useQuietRefresh";

/** Which session it is, over what can be done about it. */
export const When = ({ of }: { of: Pick<TutorSession, "start" | "end"> }) => (
  <p className={s.when}>
    {dateLong(of.start)}, {clock(of.start)} to {clock(of.end)}
  </p>
);

export function Missed({
  of,
  student,
  onSaved,
  onKeep,
  onDone,
}: {
  of: Pick<TutorSession, "id" | "who" | "status" | "start" | "end">;
  student: { clerkId: string; first: string };
  /** Marked missed, or (false) as held after all. */
  onSaved: (missed: boolean) => void;
  /** Left as it was. */
  onKeep: () => void;
  onDone: () => void;
}) {
  const [missed, setMissed] = useState(of.status === "no_show");
  const refresh = useQuietRefresh();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mark = async (undo: boolean) => {
    setBusy(true);
    setError(null);
    const r = await actionOwnNoShow({ sessionId: of.id, undo }).catch(() => null);
    setBusy(false);
    if (!r?.ok) {
      // it may have been changed on another page, so the sessions are read again
      if (r) refresh();
      return setError(r?.error ?? "That didn't save. Check the connection.");
    }
    setMissed(!undo);
    onSaved(!undo);
    const id = `status ${of.id}`;
    if (undo) unmarkDone(id);
    else markDone({ id, kind: "status" });
    if (undo) onKeep();
  };

  return (
    <>
      <Says>{`${of.who} didn't come`}</Says>
      <When of={of} />
      {missed ? (
        <p className={s.when} role="status">
          {student.first} missed this one. No status is asked for.
        </p>
      ) : (
        <Hears
          student={student}
          what="missed"
          before="The session is marked as missed, and no status is asked for."
        />
      )}
      {error && <Say tone="problem">{error}</Say>}
      <div className={s.ends}>
        <button
          type="button"
          className={kit.go}
          disabled={busy}
          onClick={() => (missed ? onDone() : void mark(false))}
        >
          {missed ? "Done" : "Mark as missed"}
        </button>
        <button
          type="button"
          className={kit.quiet}
          disabled={busy}
          onClick={() => (missed ? void mark(true) : onKeep())}
        >
          {missed ? "They did come" : "Go back"}
        </button>
      </div>
    </>
  );
}
