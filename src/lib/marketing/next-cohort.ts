// "When does the next cohort start?", answered from the cohorts whose registration is open: the same list
// Reserve sells from and the Program page names (src/lib/reserve/programs.ts). The home page, the FAQ and
// the chat assistant all answer it here. Words: site-copy.ts, section 71 ("next ..."); with none open,
// Reserve's own closed line.
import { endOfCentralDay } from "@/lib/dates/test-day";
import { allPrograms, openPrograms, satLabel, type OpenProgram } from "@/lib/reserve/programs";
import { RESERVE } from "./reserve-copy";
import { section } from "./site-copy";
import type { TimedAnswer } from "./timed-answer";

/** Where the answer goes in a question-and-answer line of site-copy.ts (sections 13 and 71). */
export const NEXT_COHORT = "{next cohort}";

const and = new Intl.ListFormat("en-US", { type: "conjunction" });

/** The answer for these open cohorts; `closes` adds the day registration closes (the FAQ says it). */
export function nextCohortAnswer(open: readonly OpenProgram[], { closes = false } = {}): string {
  const [next, ...later] = open;
  if (!next) return RESERVE.closed.line;
  const w = section(71);
  const day = (p: OpenProgram) => satLabel(p.startDate);
  return [
    w["next start"].replace("{start}", day(next)),
    closes && w["next closes"].replace("{close}", satLabel(next.closeDay)),
    later.length === 1 && w["next later one"].replace("{start}", day(later[0])),
    later.length > 1 && w["next later"].replace("{starts}", and.format(later.map(day))),
  ]
    .filter(Boolean)
    .join(" ");
}

/** For a page built once (the home page): the answer now, then each answer that follows as registration
 *  closes, each ending at the instant its first cohort closes (midnight Central after the close day, as
 *  an absolute time, so the visitor's own zone cannot matter). */
export function nextCohortAnswers(now: Date, opts: { closes?: boolean } = {}): TimedAnswer[] {
  const all = allPrograms();
  const answers: TimedAnswer[] = [];
  for (let i = 0; i <= all.length; i++) {
    const ends = i < all.length ? endOfCentralDay(all[i].closeDay) : null;
    if (ends && ends.getTime() <= now.getTime()) continue;
    // the moment just before this one ends, so openPrograms sees exactly the cohorts open in this stretch
    const at = ends ? new Date(ends.getTime() - 1) : endOfCentralDay(all[all.length - 1].closeDay);
    answers.push({
      until: ends?.toISOString() ?? null,
      text: nextCohortAnswer(openPrograms(at), opts),
    });
  }
  return answers;
}

/** Question-and-answer pairs with the next-cohort answer filled in. */
export function withNextCohort(qa: [string, string][], answer: string): [string, string][] {
  return qa.map(([q, a]) => [q, a.replace(NEXT_COHORT, answer)]);
}

/** The question whose answer is the next-cohort one, if `qa` has it. */
export const nextCohortQuestion = (qa: [string, string][]) =>
  qa.find(([, a]) => a.includes(NEXT_COHORT))?.[0];
