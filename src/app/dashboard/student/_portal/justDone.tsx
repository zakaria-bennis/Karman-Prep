"use client";

// What an ending has just said, on the page under it at once. The portal reads the student again when an activity
// closes (router.refresh, PlayLayer.tsx), and until that answer is in, a few seconds on a phone, the page went on
// with what it knew before: "One task starts a streak" after an ending that said "1 day streak". The ending's own
// facts stand in for those seconds; the first new read from the server takes their place. No read of its own.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { PortalData } from "@/lib/portal/data";
import type { EndView } from "./play/end-view";

type Done = {
  /** The streak with today in it. */
  streak?: number;
  daily?: boolean;
  challenge?: boolean;
  /** Its questions, by id, and whether each was answered right: the last answer counts. */
  right: Record<string, boolean>;
};

const NONE: ReadonlySet<string> = new Set();
const Tell = createContext<(done: Done) => void>(() => undefined);
const Right = createContext<ReadonlySet<string>>(NONE);

/** `data` as an ending left it. */
function after(data: PortalData, done: Done): PortalData {
  const { streak } = done;
  const { homework } = data;
  return {
    ...data,
    // Today's own list reads these two, not `today` below
    ...(homework
      ? {
          homework: {
            ...homework,
            dailyDone: homework.dailyDone || !!done.daily,
            challengeDone: homework.challengeDone || !!done.challenge,
          },
        }
      : {}),
    ...(streak === undefined ? {} : { streak, bestStreak: Math.max(data.bestStreak, streak) }),
    // all of it goes along: without `shared` the page took it for another day and was built anew, which shut the
    // activity its "Next" had just opened (found 2026-12-31)
    today: {
      ...data.today,
      dailyDone: data.today.dailyDone || !!done.daily,
      challengeDone: data.today.challengeDone || !!done.challenge,
      kept: streak === undefined ? data.today.kept : true,
    },
  };
}

/** Hands `data` down through `children`, with what was finished since it was read. */
export function JustDone({
  data,
  children,
}: {
  data: PortalData | null;
  children: (data: PortalData | null) => ReactNode;
}) {
  // kept beside the read it adds to: a newer read has it all, and drops it
  const [since, setSince] = useState<{ read: PortalData; done: Done } | null>(null);
  const tell = useCallback(
    (done: Done) => {
      if (!data) return;
      setSince((was) => {
        const before = was?.read === data ? was.done : null;
        return {
          read: data,
          done: { ...before, ...done, right: { ...before?.right, ...done.right } },
        };
      });
    },
    [data]
  );
  const done = since && since.read === data ? since.done : null;
  const now = useMemo(() => (data && done ? after(data, done) : data), [data, done]);
  const right = useMemo(() => {
    const ids = Object.entries(done?.right ?? {}).flatMap(([id, ok]) => (ok ? [id] : []));
    return ids.length ? new Set(ids) : NONE;
  }, [done]);
  return (
    <Tell.Provider value={tell}>
      <Right.Provider value={right}>{children(now)}</Right.Provider>
    </Tell.Provider>
  );
}

/** Questions answered right since the page's sittings were read: no longer mistakes to fix. */
export const useJustRight = () => useContext(Right);

/** For the player: notes what each ending says, and tells the page as the player leaves the screen, in the same
 *  frame. Returns what notes a graded activity's answers. */
export function useNoteDone(end: EndView | null) {
  const tell = useContext(Tell);
  const latest = useRef(tell);
  useLayoutEffect(() => {
    latest.current = tell;
  }, [tell]);
  const note = useRef<Done | null>(null);
  const add = useCallback((more: Partial<Done>) => {
    const was = note.current;
    note.current = { ...was, ...more, right: { ...was?.right, ...more.right } };
  }, []);
  useEffect(() => {
    if (!end) return;
    add({
      ...(end.streak ? { streak: end.streak.days } : {}),
      ...(end.activity === "daily" ? { daily: true } : {}),
      ...(end.activity === "challenge" ? { challenge: true } : {}),
    });
  }, [end, add]);
  useLayoutEffect(
    () => () => {
      if (note.current) latest.current(note.current);
      note.current = null;
    },
    []
  );
  return useCallback(
    (reviews: Record<string, { isCorrect: boolean }>) =>
      add({
        right: Object.fromEntries(Object.entries(reviews).map(([id, r]) => [id, r.isCorrect])),
      }),
    [add]
  );
}
