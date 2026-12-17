import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { LevelState } from "@/lib/levels/rules";
import { effective } from "@/lib/levels/rules";
import { climb, levelFromAnswers } from "@/lib/student/levels";
import { withAnswerStates } from "./answer-states";

const at = (minutes: number) => new Date(Date.UTC(2026, 11, 1) + minutes * 60_000).toISOString();

describe("the Daily 10 sees portal practice (data audit, 2026-12-04)", () => {
  it("gives a sub-skill with answers and no saved level the level its answers give", () => {
    const states = withAnswerStates(new Map(), [
      { subSkillId: "sub-a", correct: true, at: at(1) },
      { subSkillId: "sub-a", correct: false, at: at(5) },
    ]);
    const a = states.get("sub-a");
    // answered, so no longer "never practiced" (level 0), and last practiced at the newest answer
    expect(a?.level).toBeGreaterThan(0);
    expect(a?.answered).toBe(2);
    expect(a?.lastPracticedAt).toBe(at(5));
  });

  it("keeps a saved level, takes the newer last practice, and adds nothing without answers", () => {
    const saved: LevelState = { level: 3, run: 2, answered: 9, lastPracticedAt: at(5) };
    // newer portal answers: the level stays, the last practice moves up (data audit review)
    const newer = withAnswerStates(new Map([["sub-a", saved]]), [
      { subSkillId: "sub-a", correct: false, at: at(9) },
    ]);
    expect(newer.get("sub-a")).toEqual({ ...saved, lastPracticedAt: at(9) });
    // older answers never move it back
    const older = withAnswerStates(new Map([["sub-a", saved]]), [
      { subSkillId: "sub-a", correct: true, at: at(1) },
    ]);
    expect(older.get("sub-a")).toEqual(saved);
    expect(withAnswerStates(new Map(), []).size).toBe(0);
  });

  it("decays once: weeks after the last answer, the ranking's level is the one rule's level", () => {
    // forty right answers on one day, nine weeks before now
    const answers = Array.from({ length: 40 }, (_, i) => ({
      subSkillId: "sub-a",
      correct: true,
      at: at(i),
    }));
    const now = Date.parse(at(0)) + 63 * 86_400_000;
    const state = withAnswerStates(new Map(), answers).get("sub-a")!;
    // saved before decay, as the quiz flows save it
    expect(state.level).toBe(climb(answers).level);
    // the ranking applies decay once (effective); the student's real level with decay to now
    const ranked = effective(state, new Date(now)).level;
    expect(ranked).toBe(levelFromAnswers(answers, now));
    // and decay did take something off, so the case is a real one
    expect(ranked).toBeLessThan(state.level);
  });
});
