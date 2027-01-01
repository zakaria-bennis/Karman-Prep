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
import { usePortalData } from "./portalData";
import { Group, Say } from "./settingsControls";
import { dayName, designSatDates, satChecklist, setSetting, useSettings } from "./settingsStore";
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
  /** The dates as last ticked, while a save is under way: a tick made meanwhile is saved right after it. */
  const wanted = useRef<string[] | null>(null);

  useEffect(() => {
    if (!real) return;
    let live = true;
    actionSatDates({})
      .then((r) => {
        if (!live) return;
        if (!r.ok) return setSaid({ tone: "problem", text: r.error });
        setChosen(r.chosen);
        setPro(r.pro);
        setSetting("testDate", r.next);
      })
      .catch(() => live && setSaid({ tone: "problem", text: "Your dates didn't load." }));
    return () => {
      live = false;
    };
  }, [real]);

  const list = satChecklist(real ? real.satDates : designSatDates(), chosen);

  const tick = async (day: string) => {
    if (list.fixed.has(day)) return;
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
        setSetting("testDate", r.next);
        if (wanted.current === next) return setChosen(r.chosen);
        next = wanted.current;
      }
    } finally {
      wanted.current = null;
      setBusy(false);
    }
  };

  return (
    <Group title="Test dates">
      <div className={own.list} aria-busy={busy || undefined}>
        {list.dates.map((day) => {
          const on = list.ticked.has(day);
          return (
            <label key={day} className={own.date} data-on={on || undefined}>
              <input
                type="checkbox"
                checked={on}
                disabled={list.fixed.has(day)}
                onChange={() => void tick(day)}
              />
              <span>{dayName(day)}</span>
              {day === list.next ? <em className={own.next}>Next</em> : <em />}
            </label>
          );
        })}
      </div>
      {pro && <Say tone="note">{pro}</Say>}
      {said && <Say tone={said.tone}>{said.text}</Say>}
    </Group>
  );
}
