import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { LevelState } from "@/lib/levels/rules";
import { withAnswerStates } from "./answer-states";

const at = (minutes: number) => new Date(Date.UTC(2026, 11, 1) + minutes * 60_000).toISOString();
const NOW = Date.UTC(2026, 11, 2);

describe("the Daily 10 sees portal practice (data audit, 2026-12-04)", () => {
  it("gives a sub-skill with answers and no saved level the level its answers give", () => {
    const states = withAnswerStates(
      new Map(),
      [
        { subSkillId: "sub-a", correct: true, at: at(1) },
        { subSkillId: "sub-a", correct: false, at: at(5) },
      ],
      NOW
    );
    const a = states.get("sub-a");
    // answered, so no longer "never practiced" (level 0), and last practiced at the newest answer
    expect(a?.level).toBeGreaterThan(0);
    expect(a?.answered).toBe(2);
    expect(a?.lastPracticedAt).toBe(at(5));
  });

  it("keeps a saved level as it is, and adds nothing without answers", () => {
    const saved: LevelState = { level: 3, run: 2, answered: 9, lastPracticedAt: at(0) };
    const states = withAnswerStates(
      new Map([["sub-a", saved]]),
      [{ subSkillId: "sub-a", correct: false, at: at(9) }],
      NOW
    );
    expect(states.get("sub-a")).toEqual(saved);
    expect(withAnswerStates(new Map(), [], NOW).size).toBe(0);
  });
});
