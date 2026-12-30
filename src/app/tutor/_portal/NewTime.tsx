"use client";

// The new day and time of a session, as two fields: for moving one (MoveSession.tsx) and for asking Karman to
// (AskMove.tsx).
import st from "./statuses.module.css";

const two = (n: number) => String(n).padStart(2, "0");
/** A day as the date field has it. */
const dayOf = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

export type At = { day: string; time: string };

export const atOf = (iso: string): At => {
  const d = new Date(iso);
  return { day: dayOf(d), time: `${two(d.getHours())}:${two(d.getMinutes())}` };
};

export const NewTime = ({ at, onPick }: { at: At; onPick: (more: Partial<At>) => void }) => (
  <div className={st.when}>
    <label>
      New day
      <input
        type="date"
        min={dayOf(new Date())}
        value={at.day}
        onChange={(e) => onPick({ day: e.target.value })}
      />
    </label>
    <label>
      New time
      <input type="time" value={at.time} onChange={(e) => onPick({ time: e.target.value })} />
    </label>
  </div>
);
