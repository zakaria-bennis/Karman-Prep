"use client";

// Rows that open where they are, and leave once they are settled: Today's list, the workshops, the
// moderation queue. One row is open at a time. Opening slides the rows under it down (their transform,
// never their size); a settled row draws its check, slips away and the space it held closes behind it,
// the same move a finished piece of homework makes (homeworkMotion.ts, finish).
import { LayoutGroup, motion } from "framer-motion";
import {
  createContext,
  useCallback,
  useContext,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { finish } from "@/app/dashboard/student/_portal/homeworkMotion";
import { SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { useStill } from "@/lib/painting/useStill";
import { soft } from "./ui";
import op from "./opens.module.css";

export { op };

const Opened = createContext<{ open: string | null; set: (id: string | null) => void }>({
  open: null,
  set: () => {},
});

export function OpenList({
  children,
  label,
  first = null,
}: {
  children: ReactNode;
  label: string;
  /** The row that is open when the list arrives (a link to one). */
  first?: string | null;
}) {
  const [open, set] = useState<string | null>(first);
  const value = useMemo(() => ({ open, set }), [open]);
  return (
    <Opened.Provider value={value}>
      <LayoutGroup>
        <ul className={op.list} aria-label={label}>
          {children}
        </ul>
      </LayoutGroup>
    </Opened.Provider>
  );
}

const Leaving = createContext<(then: () => void) => void>((then) => then());
/** Plays the row's leaving, then calls back: the row is taken off the list there. */
export const useLeave = () => useContext(Leaving);

export function OpenRow({
  id,
  lead,
  title,
  detail,
  end,
  under = false,
  beside,
  children,
  i = 0,
}: {
  id: string;
  /** What stands at the left: a person's letters, a day from the calendar. */
  lead?: ReactNode;
  title: ReactNode;
  detail?: ReactNode;
  end?: ReactNode;
  /** On a phone, `end` stands under the words: a long pill beside them leaves the title a few letters. */
  under?: boolean;
  /** A control of its own at the row's right, pressed without opening the row: a switch. */
  beside?: ReactNode;
  children: ReactNode;
  /** Its place in the list, so rows follow each other in. */
  i?: number;
}) {
  const { open, set } = useContext(Opened);
  const still = useStill();
  const body = useId();
  const card = useRef<HTMLDivElement>(null);
  const is = open === id;
  // Once opened, what is inside stays, out of sight while the row is shut: a reply half typed is still
  // there after another row was looked at.
  const [been, setBeen] = useState(is);
  if (is && !been) setBeen(true);
  const leave = useCallback(
    (then: () => void) => {
      const el = card.current;
      const li = el?.closest("li");
      if (!el || !li) return then();
      const next = li.nextElementSibling ?? li.previousElementSibling;
      li.style.overflow = "clip";
      // the check takes the chevron's place; asked for less motion, the row only fades
      if (!still) el.dataset.settled = "";
      finish(el, () => {
        set(null);
        // the keyboard goes on from the row that rose into this one's place
        if (li.contains(document.activeElement))
          next?.querySelector("button")?.focus({ preventScroll: true });
        then();
      });
    },
    [set, still]
  );
  return (
    <motion.li
      layout={still ? false : "position"}
      transition={still ? STILL : SLIDE}
      className={op.item}
      style={{ "--i": Math.min(i, 8) } as CSSProperties}
      data-open={is || undefined}
      data-row={id}
    >
      <div ref={card} className={op.card} data-beside={beside ? "" : undefined}>
        {beside && <span className={op.beside}>{beside}</span>}
        <button
          type="button"
          className={op.head}
          data-under={under || undefined}
          aria-expanded={is}
          aria-controls={is ? body : undefined}
          onClick={() => set(is ? null : id)}
        >
          {lead}
          <span className={op.side}>
            <span className={op.words}>
              <b>{soft(title)}</b>
              {detail ? <small>{detail}</small> : null}
            </span>
            {end ? <span className={op.end}>{end}</span> : null}
          </span>
          <svg className={op.mark} viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path className={op.chev} d="M6.500 9.500L12 15l5.500-5.500" />
            <path
              data-check
              pathLength={1}
              className={op.check}
              d="M5.500 12.500l4.200 4.200L18.500 8"
            />
          </svg>
        </button>
        {been && (
          <motion.div
            id={body}
            className={op.body}
            style={{ display: is ? undefined : "none" }}
            initial={still ? false : { opacity: 0, y: -6 }}
            animate={is || still ? { opacity: 1, y: 0 } : { opacity: 0, y: -6 }}
            transition={still || !is ? STILL : { duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            <Leaving.Provider value={leave}>{children}</Leaving.Provider>
          </motion.div>
        )}
      </div>
    </motion.li>
  );
}

/** What is under an opening list moves with it (its transform), instead of jumping down. */
export function Follows({ children, className }: { children: ReactNode; className?: string }) {
  const still = useStill();
  return (
    <motion.div
      layout={still ? false : "position"}
      transition={still ? STILL : SLIDE}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** One press at a time, what went wrong beside it, and which button is working. */
export function usePress() {
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const now = useRef(false);
  const press = useCallback(
    async (
      name: string,
      go: () => Promise<{ ok: true; message?: string } | { ok: false; error: string }>,
      then?: (message: string | undefined) => void
    ) => {
      if (now.current) return;
      now.current = true;
      setBusy(name);
      setProblem(null);
      try {
        const r = await go();
        if (r.ok) then?.(r.message);
        else setProblem(r.error);
      } catch {
        setProblem("That did not go through. Try again.");
      } finally {
        now.current = false;
        setBusy(null);
      }
    },
    []
  );
  return { busy, problem, press, setProblem };
}

/** Switches that show at once and are saved one after another: a press made while another saves waits its
 *  turn. One that was refused goes back to what is saved. `at[id]` is undefined until it is pressed or
 *  given in `start`. */
export function useSwitches<V>(start: Readonly<Record<string, V | undefined>>) {
  const [at, setAt] = useState(start);
  const [problem, setProblem] = useState<string | null>(null);
  const saved = useRef(start);
  const line = useRef(Promise.resolve());
  const waiting = useRef(0);
  const turn = (
    id: string,
    next: V,
    save: () => Promise<{ ok: true } | { ok: false; error: string }>
  ) => {
    setAt((s) => ({ ...s, [id]: next }));
    setProblem(null);
    const send = async () => {
      const r = await save().catch(() => null);
      waiting.current -= 1;
      if (r?.ok) {
        saved.current = { ...saved.current, [id]: next };
        return;
      }
      const back = saved.current[id];
      // pressed again since: that press has the last word
      setAt((s) => (s[id] === next ? { ...s, [id]: back } : s));
      setProblem(r?.error ?? "That did not go through. Try again.");
    };
    line.current = waiting.current ? line.current.then(send) : send();
    waiting.current += 1;
  };
  return { at, problem, turn };
}

/** A calendar page: the weekday over the day of the month, in Central. */
export function DayTile({ iso, dim }: { iso: string; dim?: boolean }) {
  const part = (o: Intl.DateTimeFormatOptions) =>
    new Date(iso).toLocaleDateString("en-US", { timeZone: "America/Chicago", ...o });
  return (
    <span className={op.day} data-dim={dim || undefined} aria-hidden="true">
      <small>{part({ month: "short" })}</small>
      <b>{part({ day: "numeric" })}</b>
    </span>
  );
}
