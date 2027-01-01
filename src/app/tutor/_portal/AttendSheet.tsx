"use client";

// Who came to a class: everyone is down as here, so the tutor presses only those who missed it, then
// Save. Opened from Today, the class's page and Schedule. Left with marks not saved, it asks first.
import { useEffect, useRef, useState } from "react";
import { CLASSES_MAY_MISS } from "@/lib/marketing/offer";
import kit from "@/components/portal-kit/kit.module.css";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { Sheet } from "./Bits";
import { say } from "./keptFocus";
import { actionSaveAttendance } from "./teach-actions";
import { Face, clock, dayWord } from "./tutorData";
import s from "./today.module.css";

export interface AttendClass {
  id: string;
  start: string;
  name: string;
  members: { id: string; name: string; first: string; absent?: number }[];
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
  /** Marks changed and not saved. */
  const unsaved = useRef(false);
  const [asking, setAsking] = useState(false);
  const close = () => {
    unsaved.current = false;
    setAsking(false);
    onClose();
  };
  return (
    <Sheet
      open={of !== null}
      title={of ? `${dayWord(of.start)}, ${clock(of.start)}` : "Attendance"}
      onClose={() => {
        if (!unsaved.current) return close();
        setAsking(true);
        return "stay";
      }}
    >
      {of && (
        <Who
          key={of.id}
          of={of}
          readOnly={readOnly}
          asking={asking}
          onKeep={() => setAsking(false)}
          onChanged={(changed) => (unsaved.current = changed)}
          onClose={close}
          onSaved={onSaved}
        />
      )}
    </Sheet>
  );
}

function Who({
  of,
  readOnly,
  asking,
  onKeep,
  onChanged,
  onClose,
  onSaved,
}: {
  of: AttendClass;
  readOnly: boolean;
  /** They are leaving with marks not saved. */
  asking: boolean;
  onKeep: () => void;
  onChanged: (changed: boolean) => void;
  onClose: () => void;
  onSaved: (missed: string[]) => void;
}) {
  const [missed, setMissed] = useState(
    () => new Set(of.members.filter((m) => of.marks?.[m.id] === false).map((m) => m.id))
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Whoever is not as they were when the sheet opened. */
  const changed = of.members
    .map((m) => m.id)
    .filter((id) => missed.has(id) !== (of.marks?.[id] === false));
  const some = changed.length > 0;
  useEffect(() => {
    onChanged(some);
    if (!some) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- told only when it changes
  }, [some]);
  // why it did not save stands over Save, which it must not push out of sight
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (error) go.current?.scrollIntoView?.({ block: "nearest" });
  }, [error]);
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
    const r = await actionSaveAttendance({ sessionId: of.id, missed: list, changed }).catch(
      () => null
    );
    setBusy(false);
    if (!r?.ok) return setError(r?.error ?? "That didn't save. Try again.");
    onSaved(list);
    onClose();
    say("Attendance saved.");
  };
  const foot = (
    <>
      {error && <Say tone="problem">{error}</Say>}
      <button
        ref={go}
        type="button"
        className={`${kit.go} ${s.sheetGo}`}
        disabled={readOnly || busy}
        onClick={() => void save()}
      >
        Save
      </button>
    </>
  );
  if (asking)
    return (
      <>
        <p className={s.sheetLine} role="alert">
          Who missed it isn&apos;t saved yet.
        </p>
        {foot}
        <button
          type="button"
          className={`${kit.quiet} ${s.sheetGo}`}
          disabled={busy}
          onClick={onClose}
        >
          Leave without saving
        </button>
        <button type="button" className={`${kit.quiet} ${s.sheetGo}`} onClick={onKeep}>
          Go back
        </button>
      </>
    );
  return (
    <>
      <p className={s.sheetLine}>Press anyone who missed it.</p>
      <ul className={s.register}>
        {of.members.map((m) => {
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
      {foot}
    </>
  );
}
