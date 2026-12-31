"use client";

// Who came to a class: everyone is down as here, so the tutor presses only those who missed it, then
// Save. Opened from Today, the class's page and Schedule.
import { useState } from "react";
import { isTheirs } from "@/lib/guarantee/seats";
import { CLASSES_MAY_MISS } from "@/lib/marketing/offer";
import kit from "@/components/portal-kit/kit.module.css";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { Sheet } from "./Bits";
import { actionSaveAttendance } from "./teach-actions";
import { Face, clock, dayWord } from "./tutorData";
import s from "./today.module.css";

export interface AttendClass {
  id: string;
  start: string;
  name: string;
  members: { id: string; name: string; first: string; absent?: number; joinedAt?: string }[];
  /** users.id already marked: true here, false missed. */
  marks?: Record<string, boolean>;
}

export function AttendSheet({
  of,
  readOnly,
  onClose,
  onSaved,
}: {
  of: AttendClass | null;
  readOnly: boolean;
  onClose: () => void;
  onSaved: (missed: string[]) => void;
}) {
  return (
    <Sheet
      open={of !== null}
      title={of ? `${dayWord(of.start)}, ${clock(of.start)}` : "Attendance"}
      onClose={onClose}
    >
      {of && <Who key={of.id} of={of} readOnly={readOnly} onClose={onClose} onSaved={onSaved} />}
    </Sheet>
  );
}

function Who({
  of,
  readOnly,
  onClose,
  onSaved,
}: {
  of: AttendClass;
  readOnly: boolean;
  onClose: () => void;
  onSaved: (missed: string[]) => void;
}) {
  // who joined after this class is not asked about: it does not count for them (guarantee/seats.ts), unless they
  // were marked at it
  const members = of.members.filter(
    (m) => of.marks?.[m.id] !== undefined || isTheirs({ joinedAt: m.joinedAt ?? null }, of.start)
  );
  const [missed, setMissed] = useState(
    () => new Set(members.filter((m) => of.marks?.[m.id] === false).map((m) => m.id))
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const flip = (id: string) =>
    setMissed((was) => {
      const next = new Set(was);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const save = async () => {
    setBusy(true);
    setError(null);
    const list = [...missed];
    const r = await actionSaveAttendance({ sessionId: of.id, missed: list }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError(r?.error ?? "That didn't save. Try again.");
    onSaved(list);
    onClose();
  };
  return (
    <>
      <p className={s.sheetLine}>Press anyone who missed it.</p>
      <ul className={s.register}>
        {members.map((m) => {
          const out = missed.has(m.id);
          const gone = (m.absent ?? 0) + (out && of.marks?.[m.id] !== false ? 1 : 0);
          return (
            <li key={m.id}>
              <button
                type="button"
                aria-pressed={out}
                aria-label={`${m.name}: ${out ? "missed it" : "here"}`}
                disabled={readOnly || busy}
                onClick={() => flip(m.id)}
              >
                <Face name={m.name} />
                <span>
                  <b>{m.name}</b>
                  {out && gone >= CLASSES_MAY_MISS && (
                    <small>
                      {gone} missed. The guarantee allows {CLASSES_MAY_MISS}.
                    </small>
                  )}
                </span>
                <i data-out={out || undefined}>{out ? "Missed" : "Here"}</i>
              </button>
            </li>
          );
        })}
      </ul>
      {error && <Say tone="problem">{error}</Say>}
      <button
        type="button"
        className={`${kit.go} ${s.sheetGo}`}
        disabled={readOnly || busy}
        onClick={() => void save()}
      >
        Save
      </button>
    </>
  );
}
