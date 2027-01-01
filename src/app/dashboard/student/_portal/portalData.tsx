"use client";

// The signed-in student's data, handed down from the server (src/lib/portal/load.ts). With no
// student (the design page signed out) there is none, and each screen shows its stand-ins.
import {
  createContext,
  use,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { PortalData, SittingsRead } from "@/lib/portal/data";
import { browserOf } from "./browserKeys";
import { SKILLS, buildSkills, type Domain, type Section } from "./skills72";
import { centralDay } from "@/lib/dates/test-day";
import { dayStart } from "@/lib/dates/calendar-days";
import { STUDENTS, type Student, type StudentKey } from "./progressData";
import { STREAK } from "./rewardsData";
import { JustDone } from "./justDone";

const Ctx = createContext<PortalData | null>(null);

export function PortalDataProvider({
  data,
  children,
}: {
  data: PortalData | null;
  children: ReactNode;
}) {
  browserOf(data?.viewer ?? null);
  // what an ending has just said counts at once, until the read that follows it is in
  return (
    <JustDone data={data}>{(now) => <Ctx.Provider value={now}>{children}</Ctx.Provider>}</JustDone>
  );
}

/** The student's data, or null on the design page. */
export const usePortalData = () => useContext(Ctx);

/** The skills in their domains, at the student's own levels (the stand-ins with no student). */
export function useSkills(): Record<Section, Domain[]> {
  const data = useContext(Ctx);
  return useMemo(() => (data ? buildSkills(data.skills) : SKILLS), [data]);
}

/** The student behind Progress and the Mistake Log: the signed-in one, or the made-up one picked by
 *  the design page's switches. */
export function useStudent(key: StudentKey): Student {
  const data = useContext(Ctx);
  return data?.student ?? STUDENTS[key];
}

const safe = new WeakMap<Promise<SittingsRead>, Promise<SittingsRead>>();
/** The sittings, and a page cut off before they came as sittings that could not be read: the log says it didn't load,
 *  where a rejection would put the error page over the whole portal. One promise for each, as `use` needs. */
const caught = (later: Promise<SittingsRead>) => {
  // a new promise around it: what the server streams is React's own, and its `then` returns nothing
  const made =
    safe.get(later) ??
    new Promise<SittingsRead>((done) =>
      later.then(done, () => done({ sittings: [], failed: true }))
    );
  safe.set(later, made);
  return made;
};

/** The signed-in student's past sittings, which follow the first screen (PortalData.sittingsLater).
 *  Waits for them: the screen that calls this stands as its Suspense fallback until they are in, so call
 *  it only under one (the Mistake Log, under the tabs' own in ShellPage). Null where the sittings came
 *  with the student (a parent's or tutor's view) and on the design page. */
export function useSittingsRead(): SittingsRead | null {
  const later = useContext(Ctx)?.sittingsLater;
  return later ? use(caught(later)) : null;
}

/** `student` with their past sittings, for a screen that reads `student.sittings` (the Mistake Log).
 *  Waits as useSittingsRead does. A student who already carries them, and a made-up one, is returned
 *  as given. */
export function useStudentWithSittings(student: Student): Student {
  const data = useContext(Ctx);
  const read = !student.sittings && data?.student === student && data.sittingsLater;
  const got = read ? use(caught(read)) : null;
  return useMemo(
    () => (got ? { ...student, sittings: got.sittings, mistakes: got.mistakes } : student),
    [student, got]
  );
}

/** The same sittings without waiting, for a screen with no fallback of its own (a skill's page, the
 *  question picker in Messages): null until they are in, so the screen says it is loading and never
 *  "none yet", then all of them. "failed" when they could not be read: the screen says that, never "none"
 *  either. Undefined on the design page. With them, every mistake there is (`mistakes`), when it was read. */
export function useSittingsSoon():
  | Pick<SittingsRead, "sittings" | "mistakes">
  | "failed"
  | null
  | undefined {
  const data = useContext(Ctx);
  const later = data?.sittingsLater;
  const [got, setGot] = useState<{ from: Promise<SittingsRead>; read: SittingsRead } | null>(null);
  useEffect(() => {
    if (!later) return;
    let on = true;
    later.then(
      (read) => {
        if (on) setGot({ from: later, read });
      },
      // the page was cut off before they came: told, rather than waiting for good
      () => {
        if (on) setGot({ from: later, read: { sittings: [], failed: true } });
      }
    );
    return () => {
      on = false;
    };
  }, [later]);
  if (!data) return undefined;
  if (data.student.sittings)
    return { sittings: data.student.sittings, mistakes: data.student.mistakes };
  if (!later) return undefined;
  if (got?.from !== later) return null;
  return got.read.failed ? "failed" : got.read;
}

/** Today, from midnight: the signed-in student's own day as the server read it for this request, or today in Central on the design page. */
export function useToday(): Date {
  const day = useContext(Ctx)?.student?.today ?? centralDay();
  return useMemo(() => dayStart(day), [day]);
}

/** The one streak: a finished task a day keeps it (src/lib/student/streak.ts). */
export function useStreak(): number {
  return useContext(Ctx)?.streak ?? STREAK;
}

/** The longest the student has kept it (14 on the design page). */
export function useBestStreak(): number {
  return useContext(Ctx)?.bestStreak ?? 14;
}

/** For an admin only: a skill's live practice questions, original and generated (null for students,
 *  and when the counts could not be read, so the usual single count shows instead). */
export function useOriginCount(skill: string): { original: number; generated: number } | null {
  return originCountOf(useContext(Ctx)?.generatedAdmin, skill);
}

/** useOriginCount's answer from the portal's admin view. A skill missing from counts that were read
 *  has none; counts that were not read give null, never zeros. */
export function originCountOf(
  admin: PortalData["generatedAdmin"],
  skill: string
): { original: number; generated: number } | null {
  if (!admin?.counts) return null;
  return admin.counts[skill] ?? { original: 0, generated: 0 };
}
