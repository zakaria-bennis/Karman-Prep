"use client";
// The Mistake Log's sittings from before the ones the portal sent. The page is sent the newest few hundred
// questions; "Show earlier" brings the rest, a page at a time, as far back as the student's first day.
// Practice and exams come in parts that reach back to different days. A sitting older than the part that is
// behind waits until that part has reached it, so nothing is ever added above what is being read.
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
    // by the moment it was begun: an hour shown can come round twice when the clocks change
    (a, b) =>
      a.began && b.began ? Date.parse(b.began) - Date.parse(a.began) : b.day - a.day || b.at - a.at
  );
}

/** The moment both parts have reached: where the one that is behind stops. Null: both are whole. */
function reached(earlier: SittingsRead["earlier"]): number | null {
  const ends = [earlier?.practice, earlier?.exams].flatMap((at) => (at ? [Date.parse(at)] : []));
  return ends.length ? Math.max(...ends) : null;
}

/** The sittings with nothing missing between them. */
export function whole(
  sittings: readonly RealSitting[],
  earlier: SittingsRead["earlier"]
): readonly RealSitting[] {
  const from = reached(earlier);
  if (from === null) return sittings;
  return sittings.filter((s) => !s.began || Date.parse(s.began) >= from);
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
  const earlier = kept ? kept.earlier : read?.earlier;
  const shown = useMemo(
    () => (student.sittings ? { ...student, sittings: whole(sittings, earlier) } : student),
    [student, sittings, earlier]
  );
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
          // only the part that is behind; the other waits for it
          const line = reached(from);
          const behind = (at: string | null) => (at && Date.parse(at) === line ? at : null);
          const before = { practice: behind(from.practice), exams: behind(from.exams) };
          const got = await actionEarlierSittings({ before, today, days });
          if (!got) {
            say(NOT_LOADED);
            break;
          }
          const had = new Set(whole(all, from).map((s) => s.id));
          all = joined(all, got.sittings);
          const next = {
            practice: before.practice ? (got.earlier?.practice ?? null) : from.practice,
            exams: before.exams ? (got.earlier?.exams ?? null) : from.exams,
          };
          from = next.practice || next.exams ? next : null;
          setKept({ sittings: all, earlier: from });
          if (whole(all, from).some((s) => !had.has(s.id) && wanted(s))) break;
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
  return { student: shown, more: earlier ? more : null, loading };
}
