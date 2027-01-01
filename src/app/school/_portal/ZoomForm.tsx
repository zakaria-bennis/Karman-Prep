"use client";
// Where a teacher pastes the class's Zoom link, once, with the days and the time it meets (Class settings).
// Every student of the class then has a Join button on their Homework. Taken away, the button goes too.
import { useState } from "react";
import { zoomLinkIn } from "@/lib/school/meeting";
import {
  LENGTHS,
  meetingWords,
  nextMeeting,
  onClockOf,
  type Meeting,
} from "@/lib/school/meeting-times";
import list from "@/components/portal-kit/select.module.css";
import { saveMeeting } from "../actions";
import { Problem, useAct } from "./act";
import { Ask } from "./Ask";
import { QUIET } from "./btn";
import s from "./school.module.css";
import z from "./zoomForm.module.css";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const myZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function ZoomForm({ classId, meeting }: { classId: string; meeting: Meeting | null }) {
  const act = useAct();
  const [url, setUrl] = useState(meeting?.url ?? "");
  // a class set on another clock is shown on this one, as its students see it
  const shown = () => meeting && onClockOf(meeting, myZone(), Date.now());
  const [days, setDays] = useState<number[]>(() => shown()?.days ?? []);
  const [at, setAt] = useState(() => shown()?.at ?? "16:00");
  const [minutes, setMinutes] = useState(meeting?.minutes ?? 60);
  const [said, setSaid] = useState<string | null>(null);
  const change =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      setSaid(null);
      act.clear();
      set(value);
    };
  const save = () => {
    const was = shown();
    // the days and the time left as they were keep the clock the class was set on
    const same = was && was.at === at && was.days.join() === [...days].sort().join();
    const when = same
      ? { days: meeting!.days, at: meeting!.at, zone: meeting!.zone }
      : { days, at, zone: myZone() };
    const next = { url, minutes, ...when };
    act.run(
      () => saveMeeting({ classId, meeting: next }),
      (r) => {
        if (!r.ok) return;
        // Zoom's whole invitation becomes the one link kept from it
        setUrl(zoomLinkIn(url) ?? url);
        setSaid(
          `Saved. Next: ${meetingWords(nextMeeting({ ...next, days: [...next.days].sort() }, Date.now()).start, Date.now())}.`
        );
      }
    );
  };
  return (
    <form
      className={z.zoom}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <label className={s.field}>
        <span>Zoom link</span>
        <input
          className={s.input}
          value={url}
          maxLength={4000}
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          placeholder="Paste the link or Zoom's invitation"
          onChange={(e) => change(setUrl)(e.target.value)}
        />
      </label>
      {(url.trim() !== "" || meeting) && (
        <>
          <div className={z.days} role="group" aria-label="Days it meets">
            {DAYS.map((name, i) => {
              const on = days.includes(i);
              return (
                <button
                  key={name}
                  type="button"
                  className={s.chip}
                  role="checkbox"
                  aria-checked={on}
                  aria-label={name}
                  onClick={() => change(setDays)(on ? days.filter((d) => d !== i) : [...days, i])}
                >
                  {name.slice(0, 3)}
                </button>
              );
            })}
          </div>
          <div className={z.time}>
            <label className={s.field}>
              <span>Starts</span>
              <input
                className={s.input}
                type="time"
                value={at}
                required
                onChange={(e) => change(setAt)(e.target.value)}
              />
            </label>
            <label className={s.field}>
              <span>Length</span>
              <select
                className={`${s.input} ${list.select}`}
                value={minutes}
                onChange={(e) => change(setMinutes)(Number(e.target.value))}
              >
                {[...new Set([...LENGTHS, minutes])]
                  .sort((a, b) => a - b)
                  .map((n) => (
                    <option key={n} value={n}>
                      {n} minutes
                    </option>
                  ))}
              </select>
            </label>
          </div>
          <div className={s.inline}>
            <button
              type="submit"
              className={QUIET}
              disabled={!url.trim() || !days.length}
              aria-busy={act.pending || undefined}
            >
              {url.trim() && !days.length ? "Pick a day" : "Save"}
            </button>
            {meeting && (
              <Ask
                title="Take the link away?"
                yes="Take it away"
                no="Keep the link"
                act={() => saveMeeting({ classId, meeting: null })}
                after={() => {
                  setUrl("");
                  setDays([]);
                  setSaid(null);
                  act.clear();
                }}
                trigger={(ask) => (
                  <button type="button" className={s.minor} onClick={ask}>
                    Take the link away
                  </button>
                )}
              >
                The class will no longer have a Join button for its meetings.
              </Ask>
            )}
          </div>
        </>
      )}
      {said && (
        <p className={s.says} role="status">
          {said}
        </p>
      )}
      <Problem of={act} />
    </form>
  );
}
