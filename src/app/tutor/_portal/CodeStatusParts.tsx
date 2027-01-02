// The pieces round an outside tutor's status (CodeStatus.tsx): when the session was, and its homework. The note on
// homework the words leave out is a Karman tutor's too (StatusPage.tsx).
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import kit from "@/components/portal-kit/kit.module.css";
import { LENGTHS, type SessionTime } from "@/lib/tutor-portal/code-status";
import st from "./statuses.module.css";
import s from "./student.module.css";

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

/** Told when the status's times are another clock's than the one the tutor sees. */
export function FamilyTime({ zone, at }: { zone: string | null; at: string }) {
  const hourIn = (timeZone?: string) => new Date(at).toLocaleString("en-US", { timeZone });
  if (!zone || hourIn(zone) === hourIn()) return null;
  return <p className={s.quiet}>Times are in the family&apos;s own time.</p>;
}

/** Ticked homework that the words have no sentence of: nothing goes until they agree. */
export function Unnamed({ skills, onAdd }: { skills: readonly string[]; onAdd: () => void }) {
  return (
    <div className={`${st.sendBar} ${st.line}`}>
      <Say tone="problem">
        {`Your words don't name this homework: ${skills.join("; ")}. Untick it, or add the sentence.`}
      </Say>
      <button type="button" className={kit.quiet} onClick={onAdd}>
        Add the sentence
      </button>
    </div>
  );
}

const two = (n: number) => String(n).padStart(2, "0");
export const localDay = (at: Date) =>
  `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;

/** A session on the Schedule, as this screen's own fields have it. */
export function timeOf(held: { start: string; minutes: number }): SessionTime {
  const at = new Date(held.start);
  return {
    day: localDay(at),
    time: `${two(at.getHours())}:${two(at.getMinutes())}`,
    minutes: held.minutes,
  };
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

/** Why isn't known, unless this device is offline. */
export const unkept = () =>
  `Your changes weren't kept. ${navigator.onLine ? "Try again." : "Check the connection."}`;

/** About no session on the Schedule: the status says no time unless the tutor fills one in. */
export const NO_TIME: SessionTime = { day: "", time: "", minutes: 60 };

export const flipped = (all: readonly string[], skill: string) =>
  all.includes(skill) ? all.filter((x) => x !== skill) : [...all, skill];
