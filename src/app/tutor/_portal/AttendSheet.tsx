"use client";

// One class on its day, as Zoom recorded it: who was there and when, who missed it, and what an admin is still checking
// (src/lib/attendance/rooms.ts). There is nothing to press. Opened from the class's page; read as it opens.
import { useCallback, useEffect, useState } from "react";
import { cameWords } from "@/lib/attendance/rules";
import { CLASSES_MAY_MISS } from "@/lib/marketing/offer";
import type { ClassDaySheet } from "@/lib/tutor-portal/class-day";
import { STAND_WORDS } from "@/lib/tutor-portal/stand";
import kit from "@/components/portal-kit/kit.module.css";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { Sheet } from "./Bits";
import { actionClassDay } from "./teach-actions";
import { Face, clock, dayWord } from "./tutorData";
import s from "./today.module.css";

export interface AttendClass {
  id: string;
  start: string;
  /** The class's name. */
  who: string;
}

export function AttendSheet({ of, onClose }: { of: AttendClass | null; onClose: () => void }) {
  return (
    <Sheet
      open={of !== null}
      title={of ? `${of.who}, ${dayWord(of.start)}, ${clock(of.start)}` : "Attendance"}
      onClose={onClose}
    >
      {of && <Day key={of.id} id={of.id} />}
    </Sheet>
  );
}

/** Reads who was in it on its day. */
function Day({ id }: { id: string }) {
  const [day, setDay] = useState<ClassDaySheet | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    setError(null);
    actionClassDay({ sessionId: id })
      .then((r) => (r.ok ? setDay(r.value) : setError(r.error)))
      .catch(() => setError("That didn't load. Try again."));
  }, [id]);
  useEffect(load, [load]);
  if (error)
    return (
      <>
        <Say tone="problem">{error}</Say>
        <button type="button" className={`${kit.quiet} ${s.sheetGo}`} onClick={load}>
          Try again
        </button>
      </>
    );
  if (!day)
    return (
      <p className={s.sheetLine} role="status">
        Opening
      </p>
    );
  return <Who day={day} />;
}

type Member = ClassDaySheet["members"][number];
/** What stands at the right of a name, and under it. */
function wordsOf(m: Member, waits: boolean): { is: string; line?: string } {
  const times = m.came ? cameWords(m.came) : undefined;
  if (m.here) return { is: "Here", line: times };
  if (m.here === false)
    return {
      is: "Missed",
      line:
        m.absent >= CLASSES_MAY_MISS
          ? `${m.absent} missed. The guarantee allows ${CLASSES_MAY_MISS}.`
          : undefined,
    };
  if (m.asking) return { is: "Not sure", line: "An admin is checking" };
  return { is: waits ? "Not yet" : "No record", line: times };
}

function Who({ day }: { day: ClassDaySheet }) {
  const { stand, members, tutor } = day;
  if (!stand) return <p className={s.sheetLine}>Who came shows here once the class is over.</p>;
  return (
    <>
      {stand !== "held" && <p className={s.sheetLine}>{STAND_WORDS[stand]}.</p>}
      {stand === "held" && members.length === 0 && (
        <p className={s.sheetLine}>Nobody was in this class. It was held.</p>
      )}
      {tutor && <p className={s.sheetLine}>You were there {cameWords(tutor)}.</p>}
      {stand !== "not_held" && members.length > 0 && (
        <ul className={s.register}>
          {members.map((m) => {
            const { is, line } = wordsOf(m, day.waits);
            return (
              <li key={m.id} data-here={m.here ?? undefined}>
                <Face name={m.name} />
                <span>
                  <b>{m.name}</b>
                  {line && <small>{line}</small>}
                </span>
                <i>{is}</i>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
