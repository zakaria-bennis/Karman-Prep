"use client";
// What a press just did, in a few words at the foot of the page ("Moved to Period 3."), read out as it
// comes and gone again after a moment. For what closes its own sheet or takes its own row away; what stays
// open says it beside the button. What went wrong is never here (act.tsx).
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import s from "./school.module.css";

/** Long enough to read it, and to write down a code that stands in it. */
const longEnough = (words: string) => Math.max(5000, words.length * 120);

/** A page that does not come by then is not coming. */
const PAGE_MS = 30_000;

type Say = (words: string, leaving?: boolean) => void;
/** `leaving`: the press opens another page, and the words wait to be read there, however long it takes. */
const Tell = createContext<Say>(() => {});
export const useTell = () => useContext(Tell);

export function Told({ children }: { children: ReactNode }) {
  const [said, setSaid] = useState<string | null>(null);
  const timer = useRef(0);
  const saying = useRef<string | null>(null);
  const tell = useCallback<Say>((words, leaving) => {
    window.clearTimeout(timer.current);
    setSaid(words || null);
    saying.current = leaving ? words : null;
    timer.current = window.setTimeout(() => setSaid(null), leaving ? PAGE_MS : longEnough(words));
  }, []);
  const path = usePathname();
  useEffect(() => {
    if (saying.current) tell(saying.current);
  }, [path, tell]);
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
