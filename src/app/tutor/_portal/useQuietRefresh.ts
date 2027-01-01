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

/** The portal's data as it was last read, and the way to read it again. */
export function usePortalData(
  first: TutorData,
  /** Made-up data (src/app/dev/tutor-tour): never read again. */
  sample = false
): [TutorData, () => void] {
  const [data, setData] = useState(first);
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
  return [first.now >= data.now ? first : data, refresh];
}
