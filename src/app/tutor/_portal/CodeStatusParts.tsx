// The fields beside an outside tutor's status (CodeStatus.tsx): when the session was, and its homework.
import { LENGTHS, type SessionTime } from "@/lib/tutor-portal/code-status";
import st from "./statuses.module.css";

/** Choices as pills, any few of them. */
export function Pills({
  name,
  of,
  on,
  most,
  off,
  flip,
}: {
  name: string;
  of: readonly string[];
  on: readonly string[];
  most: number;
  off: boolean;
  flip: (skill: string) => void;
}) {
  return (
    <div className={st.via} role="group" aria-label={name}>
      {of.map((skill) => (
        <button
          key={skill}
          type="button"
          aria-pressed={on.includes(skill)}
          disabled={off || (!on.includes(skill) && on.length >= most)}
          onClick={() => flip(skill)}
        >
          {skill}
        </button>
      ))}
    </div>
  );
}

/** When the session was, as the letter tells it. */
export function SessionTimes({
  at,
  onChange,
}: {
  at: SessionTime;
  onChange: (at: SessionTime) => void;
}) {
  return (
    <div className={st.when}>
      <label>
        Day
        <input
          type="date"
          value={at.day}
          onChange={(e) => onChange({ ...at, day: e.target.value })}
        />
      </label>
      <label>
        Started
        <input
          type="time"
          value={at.time}
          onChange={(e) => onChange({ ...at, time: e.target.value })}
        />
      </label>
      <label>
        Length
        <select
          value={at.minutes}
          onChange={(e) => onChange({ ...at, minutes: Number(e.target.value) })}
        >
          {LENGTHS.map((m) => (
            <option key={m} value={m}>
              {m} min
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

/** False when the browser allows no copy. */
export async function copyNow(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
