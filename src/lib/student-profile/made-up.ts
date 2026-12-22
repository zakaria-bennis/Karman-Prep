// Made-up students, each with one hidden problem, answering weeks of questions: the profile is tested on
// finding the problem, and on naming none that is not there, before a real student gets it. How they answer is
// written from what such a student does, not from the numbers in stories.ts. Nothing here is a claim about
// real students. Used by the tests and by scripts/study-plan/profile.ts.
import { addDayKey } from "@/lib/dates/calendar-days";
import { SKILLS72 } from "@/lib/skills/ids72";
import type { PlanAnswer } from "./evidence";
import type { Habit } from "./profile";

export type Hidden = "none" | "fast-and-good" | Habit;
export interface MadeAnswer extends PlanAnswer {
  /** What really happened. */
  truth: "knew" | "slip" | "lost" | "guessed" | "no-time" | "changed";
}

/** A small seeded generator: the same student always gives the same answers. */
export function dice(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const LETTERS = ["A", "B", "C", "D"] as const;
const KINDS = ["sign", "double", "off-by-one", "decimal", "rounded", "flipped"] as const;
const START = "2026-11-02";

/** Six weeks of one student, newest first: the Daily 10, a set of eight most days, and a timed module of 27
 *  twice a week, some of whose Math answers are typed. */
export function madeUp(hidden: Hidden, seed: number): MadeAnswer[] {
  const random = dice(seed * 7919 + 13);
  const spread = (from: number, to: number) => from + random() * (to - from);
  // each has their own strength, skill by skill, and their own speed
  const base = spread(0.45, 0.8);
  const knows = new Map(
    SKILLS72.map((s) => [s.id, Math.min(0.96, Math.max(0.1, base + spread(-0.25, 0.25)))])
  );
  const own = hidden === "fast-and-good" ? 0.3 : spread(0.7, 1.25);
  if (hidden === "fast-and-good" || hidden === "slips")
    for (const s of SKILLS72) knows.set(s.id, spread(0.88, 0.97));
  const out: MadeAnswer[] = [];

  const one = (
    skillId: string,
    day: string,
    difficulty: number,
    sitting: NonNullable<PlanAnswer["sitting"]>,
    squeezed: boolean
  ): MadeAnswer => {
    const expected = Math.round(70 * (0.8 + difficulty * 0.06));
    const typed = skillId.startsWith("m-") && random() < 0.25;
    const key = typed ? "7" : LETTERS[Math.floor(random() * 4)];
    const wrong = () => LETTERS.filter((l) => l !== key)[Math.floor(random() * 3)];
    const late = sitting.of >= 20 ? sitting.place / sitting.of : 0;
    // a question's difficulty hardly matters to someone who knows it all and slips
    let p = knows.get(skillId)! - (difficulty - 4) * (hidden === "slips" ? 0.015 : 0.07);
    if (hidden === "timed-gap" && sitting.timed) p -= 0.3;
    if (hidden === "fades" && late > 0.62) p -= 0.38;
    const about = { skillId, day, difficulty, expected, sitting, key, ...(typed ? { typed } : {}) };
    const done = (
      truth: MadeAnswer["truth"],
      ok: boolean,
      share: number,
      more: Partial<MadeAnswer> = {}
    ): MadeAnswer => {
      const seconds = Math.max(1, Math.round(expected * share));
      const pick = ok ? key : typed ? "9" : wrong();
      return {
        ...about,
        ok,
        seconds,
        truth,
        path: { firstMs: seconds * 800, picks: [{ choice: pick, at: seconds * 950 }], crossed: [] },
        ...more,
      };
    };
    if (squeezed)
      return hidden === "blanks" || random() < 0.3
        ? { ...done("no-time", false, 0.01), blank: true, path: undefined }
        : done("no-time", random() < (typed ? 0.02 : 0.25), spread(0.03, 0.18));
    if (hidden === "blanks" && sitting.timed && random() > p && random() < 0.35)
      return { ...done("lost", false, spread(0.3, 1)), blank: true, path: undefined };
    if (random() < p) {
      const time = own * spread(0.6, 1.4);
      if (hidden === "changes-hurt" && !typed && random() < 0.14) {
        const last = wrong();
        const seconds = Math.round(expected * time * 1.3);
        return {
          ...done("changed", false, time * 1.3),
          changed: true,
          path: {
            firstMs: seconds * 600,
            picks: [
              { choice: key, at: seconds * 600 },
              { choice: last, at: seconds * 950 },
            ],
            crossed: [],
          },
        };
      }
      if (random() < (hidden === "slips" ? 0.22 : hidden === "typed" && typed ? 0.4 : 0.03))
        return done(
          "slip",
          false,
          time,
          typed
            ? { mistake: hidden === "typed" ? "sign" : KINDS[Math.floor(random() * KINDS.length)] }
            : {}
        );
      return done("knew", true, time);
    }
    if (random() < (hidden === "guesses" ? 0.75 : 0.1))
      return done(
        "guessed",
        random() < (typed ? 0.02 : 0.25),
        spread(0.04, 0.3),
        typed && random() < 0.5 ? { mistake: "stab" } : {}
      );
    const crossed = typed || random() < 0.5 ? [] : [wrong()];
    const ok = random() < (typed ? 0.03 : 0.27 + crossed.length * 0.1);
    const lost = done("lost", ok, own * spread(0.7, 2));
    // some people who are not sure change their minds, one way or the other
    const swap = !typed && random() < 0.15;
    return {
      ...lost,
      ...(swap && ok ? { mended: true } : {}),
      path: { ...lost.path!, crossed },
    };
  };

  const anySkill = () => SKILLS72[Math.floor(random() * SKILLS72.length)].id;
  for (let d = 0; d < 42; d++) {
    const day = addDayKey(START, d);
    const ask = (id: string, of: number, timed: boolean, skill: () => string, runsOut = 0) => {
      for (let place = 0; place < of; place++)
        out.push(
          one(
            skill(),
            day,
            1 + Math.floor(random() * 7),
            { id: `${day}:${id}`, place, of, timed },
            place >= of - runsOut
          )
        );
    };
    ask("daily", 10, false, anySkill);
    if (d % 7 < 5) {
      const id = anySkill();
      ask("set", 8, false, () => id);
    }
    if (d % 7 === 2 || d % 7 === 5)
      ask(
        "module",
        27,
        true,
        anySkill,
        hidden === "runs-out" || hidden === "blanks" ? 3 + Math.floor(random() * 4) : 0
      );
  }
  return out.reverse();
}
