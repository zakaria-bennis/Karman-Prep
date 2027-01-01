"use client";

/*
 * My SAT, Test dates (part D-5; founder's pick, mockup A, the checklist): every College Board SAT date
 * still ahead with a tick box, and the nearest ticked one marked "Next". Each tick saves the whole
 * list (src/lib/portal/sat-dates-actions.ts); the server keeps users.sat_test_date as the next date,
 * so the countdown, pacing and everything else that reads one date go on as before. A date on its own
 * test day stays ticked and fixed. The design page keeps its ticks in this browser only.
 */
import { useEffect, useRef, useState } from "react";
import { actionSatDates, actionSaveSatDates } from "@/lib/portal/sat-dates-actions";
import DidntLoad from "./DidntLoad";
import { usePortalData } from "./portalData";
import { Group, Say } from "./settingsControls";
import { dayName, designSatDates, satChecklist, setSetting, useSettings } from "./settingsStore";
import { moveRuleLine } from "@/lib/plans/keep-pro-words";
import kit from "@/components/portal-kit/kit.module.css";
import own from "./satDates.module.css";

type Said = { tone: "done" | "problem"; text: string } | null;

export function SatDates() {
  const s = useSettings();
  const real = usePortalData();
  const [chosen, setChosen] = useState<string[]>(() => (s.testDate ? [s.testDate] : []));
  const [said, setSaid] = useState<Said>(null);
  // how Pro follows the dates: the one move that is theirs, or how long it stays open and who can keep it going
  const [pro, setPro] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** The dates they chose before: until those are here nothing is drawn as not chosen, and a tick would save over them. */
  const [read, setRead] = useState<"waits" | "failed" | "here">(real ? "waits" : "here");
  const [reads, setReads] = useState(0);
  /** The dates as last ticked, while a save is under way: a tick made meanwhile is saved right after it. */
  const wanted = useRef<string[] | null>(null);
  /** The last date that was next, also while none is ticked: a later one than this is the move. */
  const held = useRef(s.testDate);
  /** Whether the one move was still theirs when a date was last next: with none ticked the server says nothing of it,
   *  and the later date ticked then spent it unasked. */
  const mine = useRef(false);
  const ruled = (r: { next: string | null; pro: string | null }) => {
    if (r.next || r.pro) mine.current = r.pro === moveRuleLine(true);
  };
  const [ask, setAsk] = useState<{ day: string; next: string } | null>(null);

  useEffect(() => {
    if (!real) return;
    let live = true;
    // a list already here stays when a later read fails
    const unread = (was: typeof read) => (was === "here" ? was : "failed");
    actionSatDates({})
      .then((r) => {
        if (!live) return;
        if (!r.ok) return setRead(unread);
        setRead("here");
        setChosen(r.chosen);
        setPro(r.pro);
        ruled(r);
        held.current = r.next ?? held.current;
        setSetting("testDate", r.next);
      })
      .catch(() => live && setRead(unread));
    return () => {
      live = false;
    };
  }, [real, reads]);

  // a date of their own that College Board's list has not (a school's test day) keeps its row once it is taken off
  const had = useRef(new Set<string>());
  for (const day of chosen) had.current.add(day);
  const list = satChecklist([...(real ? real.satDates : designSatDates()), ...had.current], chosen);

  // the one later move Private students have is spent by a tap on a date, and nothing gives it back: said first
  const tap = (day: string) => {
    if (list.fixed.has(day)) return;
    const now = wanted.current ?? chosen;
    const then = now.includes(day) ? now.filter((d) => d !== day) : [...now, day];
    const next = satChecklist(then, then).next;
    if (next && held.current && next > held.current && mine.current) return setAsk({ day, next });
    void tick(day);
  };

  const tick = async (day: string) => {
    if (list.fixed.has(day)) return;
    setAsk(null);
    let was = chosen;
    const now = wanted.current ?? chosen;
    let next = now.includes(day) ? now.filter((d) => d !== day) : [...now, day];
    setSaid(null);
    setChosen(next);
    if (!real) return;
    const saving = wanted.current !== null;
    wanted.current = next;
    if (saving) return;
    setBusy(true);
    try {
      for (;;) {
        // a date on its own test day is kept by the server as it is; only dates ahead are sent
        const dates = next.filter((d) => !list.fixed.has(d));
        const r = await actionSaveSatDates({ dates }).catch(() => null);
        if (!r?.ok) {
          // the dates go back, so the list never shows a choice that was not saved
          setChosen(was);
          return setSaid({ tone: "problem", text: r?.error ?? "That didn't work. Try again." });
        }
        was = r.chosen;
        setPro(r.pro);
        ruled(r);
        held.current = r.next ?? held.current;
        setSetting("testDate", r.next);
        if (wanted.current === next) return setChosen(r.chosen);
        next = wanted.current;
      }
    } finally {
      wanted.current = null;
      setBusy(false);
    }
  };

  if (read === "failed")
    return (
      <Group title="Test dates">
        <DidntLoad
          inline
          onRetry={() => {
            setRead("waits");
            setReads((n) => n + 1);
          }}
        />
      </Group>
    );
  return (
    <Group title="Test dates">
      <div className={own.list} aria-busy={busy || read === "waits" || undefined}>
        {list.dates.map((day) => {
          const on = list.ticked.has(day);
          return (
            <label key={day} className={own.date} data-on={on || undefined}>
              <input
                type="checkbox"
                checked={on}
                disabled={list.fixed.has(day) || read === "waits"}
                onChange={() => tap(day)}
              />
              <span>{dayName(day)}</span>
              {day === list.next ? <em className={own.next}>Next</em> : <em />}
            </label>
          );
        })}
      </div>
      {ask && (
        <div className={own.ask} role="group" aria-label="Move your SAT date">
          <p role="alert">
            Moving to {dayName(ask.next)} uses your one move. After that, your tutor or Karman
            support has to agree.
          </p>
          <button type="button" className={kit.go} onClick={() => void tick(ask.day)}>
            Move my date
          </button>
          <button type="button" className={kit.quiet} onClick={() => setAsk(null)}>
            Keep my date
          </button>
        </div>
      )}
      {pro && !ask && <Say tone="note">{pro}</Say>}
      {said && <Say tone={said.tone}>{said.text}</Say>}
    </Group>
  );
}
