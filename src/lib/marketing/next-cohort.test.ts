import { describe, expect, it } from "vitest";
import { pairs, section } from "./site-copy";
import { NEXT_COHORT, nextCohortAnswer, withNextCohort } from "./next-cohort";
import { openPrograms } from "@/lib/reserve/programs";

const at = (iso: string) => new Date(iso);
const DECEMBER = "2026-12-09T18:00:00Z";

describe("When does the next cohort start?", () => {
  it("moves on as each registration closes, and says so when every one has", () => {
    const answer = (iso: string, closes = true) =>
      nextCohortAnswer(openPrograms(at(iso)), { closes });
    expect(answer(DECEMBER)).toBe(
      "The week of March 1. Registration closes February 22. After that, a cohort starts the week of April 5."
    );
    expect(answer(DECEMBER, false)).toBe(
      "The week of March 1. After that, a cohort starts the week of April 5."
    );
    expect(answer("2027-02-23T18:00:00Z")).toBe(
      "The week of April 5. Registration closes March 29."
    );
    expect(answer("2027-03-30T05:30:00Z")).toBe(
      "Every cohort has closed its registration. Book a call and we'll see what we can do."
    );
  });

  it("fills the slot on the FAQ", () => {
    const qa = pairs(section(71).classes);
    const [q] = qa.find(([, a]) => a.includes(NEXT_COHORT))!;
    expect(q).toBe("When does the next cohort start?");
    const filled = withNextCohort(qa, "ANSWER");
    expect(filled.find(([x]) => x === q)?.[1]).toBe("ANSWER");
    expect(filled.some(([, a]) => a.includes(NEXT_COHORT))).toBe(false);
  });
});
