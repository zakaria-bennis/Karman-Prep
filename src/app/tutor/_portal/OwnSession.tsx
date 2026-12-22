"use client";

// An outside tutor's own sessions, in two pieces every page shares:
//   JoinNext     the way into the next one: its Zoom link, or, with none yet, where to add it
//   AddSession   sets one with a student: the day, the time, how long, and whether it is every week until
//                their SAT. Both see it, with the link; the status is written from it afterwards.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Row, Say, Toggle } from "@/app/dashboard/student/_portal/settingsControls";
import settings from "@/app/dashboard/student/_portal/settings.module.css";
import kit from "@/components/portal-kit/kit.module.css";
import { LENGTHS, startOf } from "@/lib/tutor-portal/code-status";
import type { RosterStudent } from "@/lib/tutor-portal/types";
import { Sheet } from "./Bits";
import type { Go } from "./go";
import { actionAddOwnSession } from "./own-session-actions";
import st from "./statuses.module.css";
import s from "./student.module.css";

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

export function AddSession({
  open,
  students,
  start,
  onClose,
  onAdded,
}: {
  open: boolean;
  students: readonly RosterStudent[];
  /** Who is chosen on arrival (clerk id); with one student given, no choice is shown. */
  start?: string;
  onClose: () => void;
  onAdded?: () => void;
}) {
  return (
    <Sheet open={open} title="Add a session" onClose={onClose}>
      {open && (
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
  const first = students.find((x) => x.clerkId === who)?.first ?? "They";
  const save = async () => {
    const begins = startOf(at);
    if (!begins || !who) return setError("Pick a day and a time.");
    setBusy(true);
    setError(null);
    const r = await actionAddOwnSession({
      studentClerkId: who,
      start: begins,
      minutes: at.minutes,
      weekly,
    }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError(r?.error ?? "That didn't save. Check the connection.");
    router.refresh();
    onAdded();
  };
  return (
    <div className={st.add}>
      {students.length > 1 && (
        <label>
          Student
          <select value={who} onChange={(e) => setWho(e.target.value)}>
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
          <input
            type="date"
            value={at.day}
            onChange={(e) => setAt({ ...at, day: e.target.value })}
          />
        </label>
        <label>
          Starts
          <input
            type="time"
            value={at.time}
            onChange={(e) => setAt({ ...at, time: e.target.value })}
          />
        </label>
        <label>
          Length
          <select
            value={at.minutes}
            onChange={(e) => setAt({ ...at, minutes: Number(e.target.value) })}
          >
            {LENGTHS.map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={settings.settings}>
        <Row name="Every week until their SAT">
          <Toggle label="Every week until their SAT" on={weekly} onChange={setWeekly} />
        </Row>
      </div>
      <p className={s.sheetLine}>{first} sees it in their portal, with the link to join.</p>
      {error && <Say tone="problem">{error}</Say>}
      <button
        type="button"
        className={`${kit.go} ${s.wide}`}
        disabled={busy}
        onClick={() => void save()}
      >
        {busy ? "Adding" : "Add session"}
      </button>
    </div>
  );
}
