import { describe, expect, it } from "vitest";
import { CLIMB } from "@/lib/marketing/climb";
import { guaranteedGain } from "@/lib/marketing/offer";
import { SKILLS72 } from "@/lib/skills/ids72";
import { scoreOf } from "@/lib/parent/view";
import { EVENING_DAYS, wyattView } from "./wyatt";

// The parent portal pictured on the SAT program page is a made-up student's, but every number on it must be
// one the real portal could show, and they are the climb on the page's own graph.
describe("Wyatt, the student in the program page's pictures", () => {
  const evenings = EVENING_DAYS.map((d) => wyattView(d).child!);

  it("scores in tens, higher every time, with every part of the guarantee on track", () => {
    const scores = evenings.map((c) => scoreOf(c.student).now!);
    expect(scores).toEqual([...scores].sort((a, b) => a - b));
    for (const c of evenings) {
      for (const e of c.student.exams)
        expect([e.score % 10, (e.rw ?? 0) + (e.math ?? 0)]).toEqual([0, e.score]);
      expect(c.promise?.state).toBe("on-track");
      // the skills at Platinum, in the list and on the line, are one number of the portal's own list
      const [rw, math] = c.skills.map((s) => s.levels);
      expect(c.proficient.at(-1)).toBe(rw[4] + math[4]);
      for (const s of c.skills)
        expect(s.levels.reduce((a, b) => a + b)).toBe(
          SKILLS72.filter((k) => k.section === s.section).length
        );
    }
  });

  it("shows the scores the page names", () => {
    const { scores, end } = CLIMB;
    expect(evenings.map((c) => scoreOf(c.student).now)).toEqual([scores[1], scores[5], end]);
    expect(scores.at(-1)).toBe(end);
    expect(evenings[2].student.exams.map((e) => e.score)).toEqual([...scores]);
    // below the target, past it, and well past it
    const target = CLIMB.start + (guaranteedGain(CLIMB.start, "cohort") ?? 0);
    expect(scores[1]).toBeLessThan(target);
    expect(scores[5]).toBeGreaterThan(target);
    expect(evenings[0].student.exams[0].score).toBe(CLIMB.start);
  });
});
