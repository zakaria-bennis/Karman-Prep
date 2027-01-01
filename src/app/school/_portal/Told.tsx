"use client";
// What a press just did, in a few words at the foot of the page ("Moved to Period 3."), read out as it
// comes and gone again after a moment. For what closes its own sheet or takes its own row away; what stays
// open says it beside the button. What went wrong is never here (act.tsx).
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import s from "./school.module.css";

/** Long enough to read it, and to write down a code that stands in it. */
const longEnough = (words: string) => Math.max(5000, words.length * 120);

const Tell = createContext<(words: string) => void>(() => {});
export const useTell = () => useContext(Tell);

export function Told({ children }: { children: ReactNode }) {
  const [said, setSaid] = useState<string | null>(null);
  const timer = useRef(0);
  const tell = useCallback((words: string) => {
    window.clearTimeout(timer.current);
    setSaid(words || null);
    timer.current = window.setTimeout(() => setSaid(null), longEnough(words));
  }, []);
  return (
    <Tell.Provider value={tell}>
      {children}
      {/* always there: a line that arrives with its words in it is not read out */}
      <p className={s.told} role="status" data-told>
        {said}
      </p>
    </Tell.Provider>
  );
}
