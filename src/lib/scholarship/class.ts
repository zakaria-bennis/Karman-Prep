// Which classes the scholarship is for, and the words that say so. Both come from SCHOLARSHIP_COHORTS in
// offer.ts, so the Terms, the plan card, the FAQ, the assistants, the portal and the server's check agree.
// Pure, safe anywhere.
import { SCHOLARSHIP_COHORTS } from "@/lib/marketing/offer";
import { allPrograms, withYear } from "@/lib/reserve/programs";

const programsOf = (ids: readonly string[]) => allPrograms().filter((p) => ids.includes(p.id));

/** "the class that starts the week of March 1, 2027", or "the classes that start ... and ...". */
export function scholarshipClassWords(ids: readonly string[] = SCHOLARSHIP_COHORTS): string {
  const starts = programsOf(ids).map((p) => withYear(p.starts, p.startDate));
  return starts.length === 1
    ? `the class that starts ${starts[0]}`
    : `the classes that start ${new Intl.ListFormat("en-US").format(starts)}`;
}

/** "the class that starts the week of March 1, 2027" */
export const SCHOLARSHIP_CLASS = scholarshipClassWords();

export const SCHOLARSHIP_ONE_EACH = SCHOLARSHIP_COHORTS.length === 1 ? "in that class" : "in each";

/** Whether a class made in the admin is one the scholarship is for: a Cohort class ending on that program's
 *  SAT, which is how a class and a program are matched everywhere (plans/cohort-sat.ts). */
export function isScholarshipClass(
  c: { tier: string; satDate: string | null },
  ids: readonly string[] = SCHOLARSHIP_COHORTS
): boolean {
  return (
    c.tier === "small_group" && programsOf(ids).some((p) => p.satDate === c.satDate?.slice(0, 10))
  );
}
