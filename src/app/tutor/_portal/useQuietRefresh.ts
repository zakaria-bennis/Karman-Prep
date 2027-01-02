"use client";
// Reads the portal's data afresh behind the page on show. By a request of its own, never the router's refresh: a move
// made while that one is under way leaves it answering for a page already left, and after two of those the router
// loads the whole page again, at an earlier address and with what was typed gone. One read at a time: what is asked
// for meanwhile is read once after it. A read that fails leaves the page as it is, and is made once more a few seconds
// later, and when the connection is back. Someone signed out is led to sign in, and back.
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

/** Once more after this long, and up to as long again: everyone's reads fail at once, and must not come back at once. */
const SOON = 3_000;

/** "moved": another page was opened and nothing was saved. */
export type Why = "moved";

/** The portal's own way to read again. Nothing to read for a part drawn outside it. */
export const Refresh = createContext<(why?: Why) => void>(() => {});
export const useQuietRefresh = () => useContext(Refresh);

/** Lays a part read by itself over the data it was asked for with. */
export type Lay = (over: TutorData, part: Partial<TutorData>) => void;

/** The portal's data as it was last read, the way to read it again, and the way to lay a part read by itself over it. */
export function usePortalData(
  first: TutorData,
  /** Made-up data (src/app/dev/tutor-tour): never read again. */
  sample = false
): [TutorData, (why?: Why) => void, Lay] {
  const [data, setData] = useState(first);
  /** The page's own data that a part was laid over: it is as old as the page's, and newer. */
  const [under, setUnder] = useState<TutorData | null>(null);
  const reading = useRef(false);
  const again = useRef(false);
  /** Something was saved since the read under way began. */
  const saved = useRef(false);
  /** The last read failed. */
  const owed = useRef(false);
  /** Since when every read was answered with "sign in". */
  const out = useRef<number | null>(null);
  /** It was made once more since it was last asked for. */
  const retried = useRef(false);
  const later = useRef<ReturnType<typeof setTimeout>>(undefined);

  const read = useCallback(async () => {
    clearTimeout(later.current);
    again.current = true;
    if (reading.current) return;
    reading.current = true;
    while (again.current) {
      again.current = false;
      saved.current = false;
      try {
        const r = await fetch("/api/tutor/portal", { signal: AbortSignal.timeout(LONGEST) });
        // signed out: 404 is the middleware's answer to that (src/middleware.ts), before the route is reached
        if (r.status !== 401 && r.status !== 404) out.current = null;
        else out.current ??= Date.now();
        const got = r.ok ? ((await r.json()) as TutorData) : null;
        owed.current = !got;
        // one from before what was just saved would take it off the page: the next one has it
        if (got && !saved.current) startTransition(() => setData(got));
      } catch {
        owed.current = true;
      }
    }
    reading.current = false;
    if (!owed.current) return;
    // not at the first: a device just woken can be signed in again a moment later, and words not saved would be gone
    if (out.current !== null && Date.now() - out.current >= SOON) {
      const here = `${window.location.pathname}${window.location.search}`;
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- nothing of this tutor's stays
      return window.location.assign(`/auth/sign-in?redirect_url=${encodeURIComponent(here)}`);
    }
    if (retried.current) return;
    retried.current = true;
    later.current = setTimeout(() => void read(), SOON * (1 + Math.random()));
  }, []);
  const refresh = useCallback(
    (why?: Why) => {
      if (sample) return;
      if (!why) saved.current = true;
      retried.current = false;
      void read();
    },
    [sample, read]
  );
  useEffect(() => () => clearTimeout(later.current), []);

  useEffect(() => {
    const back = () => {
      if (owed.current) refresh("moved");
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
