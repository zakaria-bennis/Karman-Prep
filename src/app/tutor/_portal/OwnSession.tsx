"use client";

// An outside tutor's own sessions, in two pieces every page shares:
//   JoinNext     the way into the next one: its Zoom link, or, with none yet, where to add it
//   AddSession   sets one with a student: the day, the time, how long, and whether it is every week until
//                the SAT. Both see it, with the link; the status is written from it afterwards. A time the
//                tutor teaches at already is refused, with the reason, as soon as it is picked (useFits.ts).
//                With the tutor's plan off it opens on that instead, before anything is filled in.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Row, Say, Toggle } from "@/app/dashboard/student/_portal/settingsControls";
import settings from "@/app/dashboard/student/_portal/settings.module.css";
import kit from "@/components/portal-kit/kit.module.css";
import { LENGTHS, startOf } from "@/lib/tutor-portal/code-status";
import { MOST_WEEKS, weeksUntil } from "@/lib/tutor-portal/own-session-days";
import type { RosterStudent } from "@/lib/tutor-portal/types";
import { Sheet } from "./Bits";
import type { Go } from "./go";
import { actionAddOwnSession } from "./own-session-actions";
import { PlanOff, planOff } from "./PlanOff";
import { useTutor } from "./tutorData";
import st from "./statuses.module.css";
import s from "./student.module.css";
import { useFits, zoneHere } from "./useFits";

export function JoinNext({
  url,
  onGo,
  quiet,
}: {
  url: string | null;
  onGo: Go;
  /** Beside something that matters more just now. */
  quiet?: boolean;
}) {
  const look = quiet ? kit.quiet : kit.go;
  return url ? (
    <a className={look} href={url} target="_blank" rel="noreferrer">
      Click to join
    </a>
  ) : (
    <button type="button" className={kit.quiet} onClick={() => onGo({ page: "account" })}>
      Add your Zoom link
    </button>
  );
}

const two = (n: number) => String(n).padStart(2, "0");
/** Tomorrow, as the date field has it. */
const tomorrow = () => {
  const d = new Date(Date.now() + 86_400_000);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

/** How long a weekly session runs, as it will be set (actionAddOwnSession). */
function weeklyName(start: string | null, sat: string | null): string {
  const ahead =
    sat && Date.parse(`${sat.slice(0, 10)}T23:59:59Z`) > Date.now() ? sat.slice(0, 10) : null;
  const weeks = weeksUntil(start ?? new Date().toISOString(), ahead);
  return ahead && weeks < MOST_WEEKS ? "Every week until the SAT" : `Every week for ${weeks} weeks`;
}

export function AddSession({
  open,
  students,
  start,
  onGo,
  onClose,
  onAdded,
}: {
  open: boolean;
  students: readonly RosterStudent[];
  /** Who is chosen on arrival (clerk id); with one student given, no choice is shown. */
  start?: string;
  onGo: Go;
  onClose: () => void;
  onAdded?: () => void;
}) {
  const off = planOff(useTutor());
  return (
    <Sheet open={open} title="Add a session" onClose={onClose}>
      {open && off && (
        <PlanOff
          onGo={(to) => {
            onClose();
            onGo(to);
          }}
          line="You can add sessions once it is."
        />
      )}
      {open && !off && (
        <Fields
          students={students}
          start={start}
          onAdded={() => {
            onClose();
            onAdded?.();
          }}
        />
      )}
    </Sheet>
  );
}

function Fields({
  students,
  start,
  onAdded,
}: {
  students: readonly RosterStudent[];
  start?: string;
  onAdded: () => void;
}) {
  const router = useRouter();
  const [who, setWho] = useState(start ?? students[0]?.clerkId ?? "");
  const [at, setAt] = useState(() => ({ day: tomorrow(), time: "18:00", minutes: 60 }));
  const [weekly, setWeekly] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const student = students.find((x) => x.clerkId === who);
  const begins = startOf(at);
  const ask = begins &&
    who && { studentClerkId: who, start: begins, minutes: at.minutes, weekly, zone: zoneHere() };
  const taken = useFits(ask ? { add: ask } : null);
  const save = async () => {
    if (!ask) return setError("Pick a day and a time.");
    setBusy(true);
    setError(null);
    const r = await actionAddOwnSession(ask).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError(r?.error ?? "The session wasn't saved. Check your connection.");
    router.refresh();
    onAdded();
  };
  const pick = (more: Partial<typeof at>) => {
    setError(null);
    setAt({ ...at, ...more });
  };
  const why = taken ?? error;
  const repeats = weeklyName(begins, student?.testDate ?? null);
  return (
    <div className={st.add}>
      {students.length > 1 && (
        <label>
          Student
          <select
            value={who}
            onChange={(e) => {
              setError(null);
              setWho(e.target.value);
            }}
          >
            {students.map((x) => (
              <option key={x.clerkId} value={x.clerkId}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className={st.when}>
        <label>
          Day
          <input type="date" value={at.day} onChange={(e) => pick({ day: e.target.value })} />
        </label>
        <label>
          Starts
          <input type="time" value={at.time} onChange={(e) => pick({ time: e.target.value })} />
        </label>
        <label>
          Length
          <select value={at.minutes} onChange={(e) => pick({ minutes: Number(e.target.value) })}>
            {LENGTHS.map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={settings.settings}>
        <Row name={repeats}>
          <Toggle
            label={repeats}
            on={weekly}
            onChange={(on) => {
              setError(null);
              setWeekly(on);
            }}
          />
        </Row>
      </div>
      <p className={s.sheetLine}>
        {student?.first ?? "Your student"} will see the session in Karman. We don&apos;t email
        students about it.
      </p>
      {why && <Say tone="problem">{why}</Say>}
      <button
        type="button"
        className={`${kit.go} ${s.wide}`}
        disabled={busy || taken !== null}
        onClick={() => void save()}
      >
        {busy ? "Adding" : "Add session"}
      </button>
    </div>
  );
}
