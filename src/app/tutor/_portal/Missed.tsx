"use client";

// "Didn't come", for a session of one student: from the Schedule and from an outside tutor's status. A Karman
// session is closed as its status page closes it (StatusPage.tsx); an outside tutor's own is only marked, so
// no status is asked for. Either can be taken back at once.
import { useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import kit from "@/components/portal-kit/kit.module.css";
import type { TutorSession } from "@/lib/tutor-portal/types";
import { markDone, unmarkDone } from "./doneToday";
import { actionOwnNoShow } from "./own-session-actions";
import { actionNoShow } from "./status-actions";
import s from "./schedule.module.css";

export function Missed({
  of,
  first,
  onSaved,
  onKeep,
  onDone,
}: {
  of: Pick<TutorSession, "id" | "kind" | "status">;
  first: string;
  /** Marked missed, or (false) as held after all. */
  onSaved: (missed: boolean) => void;
  /** Left as it was. */
  onKeep: () => void;
  onDone: () => void;
}) {
  const [missed, setMissed] = useState(of.status === "no_show");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mark = async (undo: boolean) => {
    setBusy(true);
    setError(null);
    const r = await (
      of.kind === "own"
        ? actionOwnNoShow({ sessionId: of.id, undo })
        : actionNoShow({ bookingId: of.id, undo })
    ).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError(r?.error ?? "That didn't save. Check the connection.");
    setMissed(!undo);
    onSaved(!undo);
    const id = `status ${of.id}`;
    if (undo) unmarkDone(id);
    else markDone({ id, kind: "status", name: `${first} didn't come` });
    if (undo) onKeep();
  };

  return (
    <>
      <p className={s.when} role={missed ? "status" : undefined}>
        {missed
          ? `${first} missed this one. No status is asked for.`
          : of.kind === "own"
            ? "The session is marked as missed, and no status is asked for."
            : "The session is marked as missed, no status goes out, and it counts in your pay in full."}
      </p>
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
