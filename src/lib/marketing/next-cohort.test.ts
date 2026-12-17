import { describe, expect, it } from "vitest";
import { pairs, section } from "./site-copy";
import {
  nextCohortAnswer,
  nextCohortAnswers,
  nextCohortQuestion,
  withNextCohort,
} from "./next-cohort";
import { answerAt } from "./timed-answer";
import { openPrograms } from "@/lib/reserve/programs";

const at = (iso: string) => new Date(iso);
// the January cohort's registration closes December 28, 2026, through midnight Central (CST)
const LAST_MINUTE_DEC_28 = "2026-12-29T05:59:00Z";
const FIRST_MINUTE_DEC_29 = "2026-12-29T06:00:00Z";

describe("When does the next cohort start?", () => {
  it("answers today with the January cohort, as the site always has", () => {
    const now = at("2026-12-09T18:00:00Z");
    expect(nextCohortAnswer(openPrograms(now))).toBe(
      "The week of January 4. After that, cohorts start the weeks of March 1 and April 5."
    );
    expect(nextCohortAnswer(openPrograms(now), { closes: true })).toBe(
      "The week of January 4. Registration closes December 28. After that, cohorts start the weeks of March 1 and April 5."
    );
  });

  it("moves on as each registration closes, and says so when every one has", () => {
    const answer = (iso: string, closes = true) =>
      nextCohortAnswer(openPrograms(at(iso)), { closes });
    expect(answer(FIRST_MINUTE_DEC_29)).toBe(
      "The week of March 1. Registration closes February 22. After that, a cohort starts the week of April 5."
    );
    expect(answer(FIRST_MINUTE_DEC_29, false)).toBe(
      "The week of March 1. After that, a cohort starts the week of April 5."
    );
    expect(answer("2027-02-23T18:00:00Z")).toBe(
      "The week of April 5. Registration closes March 29."
    );
    expect(answer("2027-03-30T05:30:00Z")).toBe(
      "Every cohort has closed its registration. Book a call and we'll see what we can do."
    );
  });

  it("gives a page built once every answer to come, each ending at an absolute instant", () => {
    const answers = nextCohortAnswers(at("2026-12-09T18:00:00Z"));
    expect(answers.map((a) => a.until)).toEqual([
      "2026-12-29T06:00:00.000Z", // midnight Central after December 28 (CST)
      "2027-02-23T06:00:00.000Z",
      "2027-03-30T05:00:00.000Z", // after March 29 (CDT)
      null,
    ]);
    // picked by instant, the same answer as the server gives at that moment, either side of each close
    for (const iso of [
      "2026-12-09T18:00:00Z",
      LAST_MINUTE_DEC_28,
      FIRST_MINUTE_DEC_29,
      "2027-02-23T05:59:00Z",
      "2027-02-23T06:00:00Z",
      "2027-03-30T04:59:00Z",
      "2027-03-30T05:00:00Z",
      "2028-01-01T00:00:00Z",
    ])
      expect(answerAt(answers, Date.parse(iso)), iso).toBe(nextCohortAnswer(openPrograms(at(iso))));
    // a page built after the first close carries only what is still to come
    expect(nextCohortAnswers(at(FIRST_MINUTE_DEC_29))).toHaveLength(3);
  });

  it("fills the slot on the home page and the FAQ, and is never the first exchange shown", () => {
    for (const n of [13, 71]) {
      const qa = n === 13 ? pairs(section(13).asks) : pairs(section(71).classes);
      const q = nextCohortQuestion(qa);
      expect(q).toBe("When does the next cohort start?");
      expect(qa[0][0]).not.toBe(q); // the first exchange is drawn on the server, before any pick
      const filled = withNextCohort(qa, "ANSWER");
      expect(filled.find(([x]) => x === q)?.[1]).toBe("ANSWER");
      expect(filled.some(([, a]) => a.includes("{next cohort}"))).toBe(false);
    }
  });
});
