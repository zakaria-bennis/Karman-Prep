"use client";
// Reads the portal's data afresh behind the page on show. By a request of its own, never the router's refresh: a move
// made while that one is under way leaves it answering for a page already left, and after two of those the router
// loads the whole page again, at an earlier address and with what was typed gone. One read at a time: what is asked
// for meanwhile is read once after it. A read that fails leaves the page as it is, and one that failed with the
// connection is made again when that is back.
import {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { TutorData } from "@/lib/tutor-portal/types";

/** A read that takes longer is given up, so that the next one can be made. */
const LONGEST = 30_000;

/** The portal's own way to read again. Nothing to read for a part drawn outside it. */
export const Refresh = createContext<() => void>(() => {});
export const useQuietRefresh = () => useContext(Refresh);

/** Lays a part read by itself over the data it was asked for with. */
export type Lay = (over: TutorData, part: Partial<TutorData>) => void;

/** The portal's data as it was last read, the way to read it again, and the way to lay a part read by itself over it. */
export function usePortalData(
  first: TutorData,
  /** Made-up data (src/app/dev/tutor-tour): never read again. */
  sample = false
): [TutorData, () => void, Lay] {
  const [data, setData] = useState(first);
  /** The page's own data that a part was laid over: it is as old as the page's, and newer. */
  const [under, setUnder] = useState<TutorData | null>(null);
  const reading = useRef(false);
  const again = useRef(false);
  const owed = useRef(false);

  const read = useCallback(async () => {
    if (sample) return;
    again.current = true;
    if (reading.current) return;
    reading.current = true;
    while (again.current) {
      again.current = false;
      owed.current = false;
      try {
        const r = await fetch("/api/tutor/portal", { signal: AbortSignal.timeout(LONGEST) });
        const got = r.ok ? ((await r.json()) as TutorData) : null;
        // asked for again meanwhile: this one may be from before what was just saved
        if (got && !again.current) startTransition(() => setData(got));
      } catch {
        owed.current = true;
      }
    }
    reading.current = false;
  }, [sample]);
  const refresh = useCallback(() => void read(), [read]);

  useEffect(() => {
    const back = () => {
      if (owed.current) refresh();
    };
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [refresh]);

  // the page itself, read anew by the router, is newer than what was read here
  const shown = first.now > data.now || (first.now === data.now && under !== first) ? first : data;
  const on = useRef(shown);
  useEffect(() => {
    on.current = shown;
  }, [shown]);
  const lay = useCallback<Lay>(
    (over, part) => {
      // read anew meanwhile, or about to be: that is newer than the part
      if (on.current !== over || reading.current) return;
      setData({ ...over, ...part });
      setUnder(first);
    },
    [first]
  );
  return [shown, refresh, lay];
}
