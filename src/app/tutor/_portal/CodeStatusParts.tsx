// The pieces round an outside tutor's status (CodeStatus.tsx): when the session was, and its homework. The note on
// homework the words leave out is a Karman tutor's too (StatusPage.tsx).
import { useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import kit from "@/components/portal-kit/kit.module.css";
import { LENGTHS, type SessionTime } from "@/lib/tutor-portal/code-status";
import { saysHours } from "@/lib/tutor-portal/status";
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
export const Unnamed = ({ skills, onAdd }: { skills: readonly string[]; onAdd: () => void }) => (
  <Amiss
    says={`Your words don't name this homework: ${skills.join("; ")}. Untick it, or add the sentence.`}
    fix="Add the sentence"
    onFix={onAdd}
  />
);

/** Something in the words that isn't so, over Send, with the button that puts it right. */
function Amiss({ says, fix, onFix }: { says: string; fix: string; onFix: () => void }) {
  return (
    <div className={`${st.sendBar} ${st.line}`}>
      <Say tone="problem">{says}</Say>
      <button type="button" className={kit.quiet} onClick={onFix}>
        {fix}
      </button>
    </div>
  );
}

/** The session's hours, when the tutor's own words give others or, with a time put in here, give none. Said at the
 *  first press; the second sends the words as they are. */
export function useAstray(
  own: string | null,
  lasts: string | null,
  put: boolean,
  /** The words came without the time that was put in beside them: the hours in them may be the right ones. */
  unsure: boolean
) {
  const [warned, setWarned] = useState<string | null>(null);
  const astray =
    own !== null && lasts && !own.includes(lasts) && (put || (!unsure && saysHours(own)));
  const of = `${lasts} ${own}`;
  return { hours: astray ? lasts : null, told: warned === of, tell: () => setWarned(of) };
}

export const Astray = ({ hours, onAdd }: { hours: string; onAdd: (hours: string) => void }) => (
  <Amiss
    says={`Your words don't give the session's hours: ${hours}. Put them in, or press again to send it as it is.`}
    fix="Put them in"
    onFix={() => onAdd(hours)}
  />
);

/** The same status was changed on another page. */
export const Newer = ({ onChoose }: { onChoose: (theirs: boolean) => void }) => (
  <div className={st.sendBar}>
    <Say tone="problem">You changed this status on another page.</Say>
    <button type="button" className={kit.quiet} onClick={() => onChoose(true)}>
      Use those words
    </button>
    <button type="button" className={kit.quiet} onClick={() => onChoose(false)}>
      Keep these
    </button>
  </div>
);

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

/** Where Karman sends it. */
export const ParentsEmail = ({ value, onType }: { value: string; onType: (v: string) => void }) => (
  <label className={st.to}>
    Parents&apos; email
    <input
      type="email"
      value={value}
      autoComplete="off"
      placeholder="name@gmail.com"
      onChange={(e) => onType(e.target.value)}
    />
  </label>
);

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

/** After "It wasn't sent": only the words are taken back. */
export const HOMEWORK_STAYS =
  "The homework is still set. To take it back, open this student on the Homework page.";
export const MISSED =
  "This session is marked as missed, so nothing was sent. If they did come, press They did come first.";
/** The answer was lost on its way here: pressed again, it goes once. */
export const UNSURE =
  "We couldn't tell if it was sent. Check the connection and press Send again today: with the same words, the parents get it only once.";
