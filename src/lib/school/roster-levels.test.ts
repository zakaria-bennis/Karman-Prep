// The school roster reads a student's levels from the same answers, by the same rule, as the
// student's own portal (data audit review, 2026-12-04): both real readers run against one in-memory
// database. The roster once counted a full test and a hinted answer the portal leaves out.
// Synthetic students and invented ids only.
import { describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase: mem } = await import("@/test/memory-supabase");
  return { createAdminClient: () => mem(t.tables).client };
});

import { loadPracticeActivity } from "@/lib/progress-glance/server";
import {
  loadRunAnswers,
  loadSkillAnswers,
  loadStoredLevels,
} from "@/lib/student/skill-levels-server";
import { SKILLS72 } from "@/lib/skills/ids72";
import { ownLevels } from "@/lib/skills/own-levels";
import { ownLevelsOf, savedLevelsBy } from "./roster";

const ME = "synthetic_roster_a";
const SKILL = "ma-skill-percentages";
const q = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const at = (n: number) => new Date(Date.UTC(2026, 10, 20, 12, n)).toISOString();

function seed() {
  const runs = [
    { id: q(900), student_id: ME, kind: "practice-set", completed_at: at(30) },
    // a full test: its answers move no level on the student's portal
    { id: q(901), student_id: ME, kind: "full-test", completed_at: at(40) },
  ];
  const responses = [
    ...[1, 2, 3, 4].map((n) => ({
      id: q(100 + n),
      run_id: q(900),
      question_id: q(n),
      skill_id: SKILL,
      is_correct: true,
      // a hint counts the answer as wrong on the student's portal
      used_hint: n === 4,
      answered_at: at(n),
      response_time_seconds: 30,
    })),
    ...[5, 6, 7, 8, 9, 10].map((n) => ({
      id: q(100 + n),
      run_id: q(901),
      question_id: q(n),
      skill_id: SKILL,
      is_correct: true,
      used_hint: false,
      answered_at: at(n + 10),
      response_time_seconds: 30,
    })),
  ];
  t.tables = memorySupabase({
    quiz_runs: runs,
    quiz_run_responses: responses,
    catalog_practice_sessions: [
      { id: q(800), student_id: ME, skill_id: SKILL, completed_at: at(50) },
    ],
    catalog_practice_responses: [
      {
        id: q(700),
        session_id: q(800),
        question_id: q(20),
        is_correct: false,
        answered_at: at(50),
        response_time_seconds: 40,
      },
    ],
    quiz_questions: Array.from({ length: 20 }, (_, n) => ({ id: q(n + 1) })),
    question_skills72: Array.from({ length: 20 }, (_, n) => ({
      question_id: q(n + 1),
      skill_id: "m-percentages",
    })),
    student_skill_levels: [],
  }).tables;
}

describe("the school roster and the student's portal read one level", () => {
  it("the same sub-skill levels from the same database", async () => {
    seed();
    const now = new Date(Date.UTC(2026, 10, 21));
    const portal = ownLevels(
      [...(await loadSkillAnswers(ME)), ...(await loadRunAnswers(ME))],
      await loadStoredLevels(ME, now.getTime()),
      now.getTime()
    );
    const { createAdminClient } = await import("@/lib/supabase/server");
    const activity = await loadPracticeActivity([ME], new Date(0), createAdminClient() as never);
    const roster = ownLevelsOf(activity.get(ME), now);
    const all = (own: typeof portal) =>
      SKILLS72.flatMap(({ id }) => [...own(id)].map(([sub, level]) => [id, sub, level]));
    // every question of the seed is a Percentages one: that skill and no other
    expect(new Set(all(portal).map(([id]) => id))).toEqual(new Set(["m-percentages"]));
    expect(all(roster)).toEqual(all(portal));
    // the full test's six right answers are on the roster's practice read (its week and time) but
    // move no level
    expect(activity.get(ME)?.answers.filter((a) => a.levels === false)).toHaveLength(6);
  });

  it("the saved levels go to the student they belong to", () => {
    const by = savedLevelsBy([
      { student_id: "synthetic_a", skill_id: "m-percentages", level: 2, at_risk: false },
      { student_id: "synthetic_b", skill_id: "m-percentages", level: 0, at_risk: false },
      { student_id: "synthetic_a", skill_id: "m-ratios", level: 3, at_risk: true },
    ]);
    expect(Object.fromEntries(by.get("synthetic_a")!)).toEqual({
      "m-percentages": { level: 2, atRisk: false },
      "m-ratios": { level: 3, atRisk: true },
    });
    expect(Object.fromEntries(by.get("synthetic_b")!)).toEqual({
      "m-percentages": { level: 0, atRisk: false },
    });
  });
});
