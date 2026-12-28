"use client";
// The Mistake Log's sittings from before the ones the portal sent. The page is sent the newest few hundred
// questions; "Show earlier" brings the rest, a page at a time, as far back as the student's first day.
import { useCallback, useMemo, useRef, useState } from "react";
import type { SittingsRead } from "@/lib/portal/data";
import { actionEarlierSittings } from "@/lib/portal/sittings-actions";
import type { RealSitting } from "./mistakeLogData";
import type { Student } from "./progressData";
import { say } from "./say";

export const NOT_LOADED = "Earlier work didn't load. Try again in a moment.";
/** The most pages one press reads while none of them holds anything the page is asking for. */
const PAGES = 4;

type Kept = {
  sittings: readonly RealSitting[];
  earlier: SittingsRead["earlier"];
};

/** Both lists as one, newest first. A sitting in both is taken from `newer`. */
export function joined(
  newer: readonly RealSitting[],
  older: readonly RealSitting[]
): readonly RealSitting[] {
  const have = new Set(newer.map((s) => s.id));
  return [...newer, ...older.filter((s) => !have.has(s.id))].sort(
    (a, b) => b.day - a.day || b.at - a.at
  );
}

/** `student` with every sitting asked for so far, and how to ask for more: null when there are none earlier. */
export function useEarlierSittings(
  student: Student,
  read: SittingsRead | null
): {
  student: Student;
  more: ((wanted: (s: RealSitting) => boolean) => Promise<void>) | null;
  loading: boolean;
} {
  const [kept, setKept] = useState<Kept | null>(null);
  const [loading, setLoading] = useState(false);
  const busy = useRef(false);
  const sittings = useMemo(
    () =>
      kept && student.sittings ? joined(student.sittings, kept.sittings) : (student.sittings ?? []),
    [student, kept]
  );
  const whole = useMemo(
    () => (kept && student.sittings ? { ...student, sittings } : student),
    [student, kept, sittings]
  );
  const earlier = kept ? kept.earlier : read?.earlier;
  const { today, days } = student;
  const more = useCallback(
    async (wanted: (s: RealSitting) => boolean) => {
      if (busy.current) return;
      busy.current = true;
      setLoading(true);
      let from = earlier;
      // what is on the page now is kept too: a later read of the portal starts nearer today
      let all = sittings;
      try {
        for (let page = 0; from && today && page < PAGES; page++) {
          const got = await actionEarlierSittings({ before: from, today, days });
          if (!got) {
            say(NOT_LOADED);
            break;
          }
          all = joined(all, got.sittings);
          from = got.earlier;
          setKept({ sittings: all, earlier: from });
          if (got.sittings.some(wanted)) break;
        }
      } catch {
        // offline, or a page from before a new version of the site
        say(NOT_LOADED);
      } finally {
        busy.current = false;
        setLoading(false);
      }
    },
    [earlier, sittings, today, days]
  );
  return { student: whole, more: earlier ? more : null, loading };
}
