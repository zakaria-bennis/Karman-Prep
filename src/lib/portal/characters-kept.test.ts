// An unlocked character is the student's for good (founder, 2026-12-26): kept the moment the server sees the challenge
// met, never taken back when the skill drops, and never given for a challenge that is not met. Invented ids only.
import { beforeEach, describe, expect, it, vi } from "vitest";

const ME = "user_invented_student";
const kept = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  asked: [] as Record<string, unknown>[],
  db: null as unknown,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => kept.db }));

import { crewOf, isUnlocked } from "@/app/dashboard/student/_portal/characterProgress";
import { SKILLS72 } from "@/lib/skills/ids72";
import { studentPlan } from "@/lib/student/plan-gate";
import { memorySupabase } from "@/test/memory-supabase";
import { keepMet, reachedGold } from "./characters-kept";
import { loadPortalData, startPortalReads } from "./load";

const READING = SKILLS72.filter((s) => s.id.startsWith("rw-")).slice(0, 5);
const gold = (level: number) =>
  READING.map((s) => ({ student_id: ME, skill_id: s.id, level, sets: 1, at_risk: false }));
const load = (own = true) =>
  loadPortalData(
    {
      clerkId: ME,
      isImpersonating: false,
      userId: "00000000-0000-4000-8000-000000000001",
      firstName: "Invented",
      email: null,
      testDate: null,
      testType: null,
      plan: studentPlan("practice"),
      homeworkOpen: 0,
      hasTutor: false,
      inSchool: false,
      hasChat: false,
      showCalendar: false,
    },
    startPortalReads(ME, Date.now(), own)
  );
const has = async (face: string, now = "fox") =>
  isUnlocked(crewOf(await load(), now).find((c) => c.face === face)!);

beforeEach(() => {
  kept.asked = [];
  const none = { diagnostic_results: [], lesson_progress: [], study_plans: null };
  const lists = { study_plan_days: [], student_notes: [], tutor_own_sessions: [] };
  kept.tables = {
    users: [{ clerk_id: ME, goal_sat_score: null, ...none, ...lists }],
    student_skill72_levels: gold(3),
    portal_rewards: [],
    quiz_runs: [],
  };
  kept.db = memorySupabase(kept.tables, {
    rpc: {
      // as the database does it (20261226064218_characters_kept.sql): it can only add
      portal_unlock: (args) => {
        kept.asked.push(args);
        const [row] = kept.tables.portal_rewards;
        const all = [...((row?.unlocked as string[]) ?? []), ...(args.p_faces as string[])];
        kept.tables.portal_rewards = [{ ...row, student_id: ME, unlocked: [...new Set(all)] }];
        return all;
      },
    },
  }).client;
});

describe("an unlocked character", () => {
  it("is there from 5 skills at Gold, and is still there when one drops", async () => {
    expect(READING).toHaveLength(5);
    expect(await has("owl")).toBe(true);
    await keepMet(ME, await load());
    expect(kept.asked).toEqual([{ p_student: ME, p_faces: ["owl"] }]);

    kept.tables.student_skill72_levels = gold(2);
    expect(await has("owl")).toBe(true);
    // with Karman now, and with the owl itself
    expect(await has("owl", "owl")).toBe(true);
    expect(await has("hedgehog")).toBe(false);
  });

  it("is written down once", async () => {
    await keepMet(ME, await load());
    await keepMet(ME, await load());
    expect(kept.asked).toHaveLength(1);
  });

  it("is not given for a challenge that is not met, nor for the one they happen to have now", async () => {
    kept.tables.student_skill72_levels = gold(3).slice(1);
    kept.tables.portal_rewards = [{ student_id: ME, face: "wolf" }];
    await keepMet(ME, await load());
    expect(kept.asked).toHaveLength(0);
  });

  it("is not given when something could not be read", async () => {
    const data = await load();
    await keepMet(ME, { ...data, unread: ["progress"] });
    await keepMet(ME, { ...data, unread: ["homework", "rewards"] });
    expect(kept.asked).toHaveLength(0);
  });
});

describe("the challenges nothing else on the portal counts", () => {
  const day = (d: number, right: number) => ({
    id: `d${d}`,
    student_id: ME,
    kind: "daily-ten",
    run_key: `daily-ten:2026-12-0${d}`,
    scope: `2026-12-0${d}`,
    completed_at: `2026-12-0${d}T20:00:00Z`,
    result: { right, total: 10 },
  });
  beforeEach(() => {
    kept.tables.student_skill72_levels = [];
    kept.tables.quiz_runs = [1, 2, 3, 4, 5, 6, 7].map((d) => day(d, d === 4 ? 10 : 6));
  });

  it("are counted from what is saved", async () => {
    const run = { id: "e1", student_id: ME, kind: "practice-set", scope: "endless:math" };
    const review = { ...run, id: "r1", scope: "review:log" };
    const set = { ...run, id: "s1", scope: "set:m-percentages" };
    kept.tables.quiz_runs.push(run, review, set);
    kept.tables.quiz_run_responses = [
      ...Array.from({ length: 25 }, (_, i) => ({ run_id: "e1", ordinal: i, question_id: `e${i}` })),
      { run_id: "r1", ordinal: 0, question_id: "q1" },
      { run_id: "s1", ordinal: 0, question_id: "q2" },
    ].map((r, i) => ({
      ...r,
      id: String(i).padStart(3, "0"),
      is_correct: true,
      answered_at: "2026-12-07T20:00:00Z",
      created_at: "2026-12-07T20:00:00Z",
    }));
    const { challenges } = await load();
    expect(challenges).toEqual({
      trials: 0,
      dailyRow: 7,
      perfect: 1,
      endlessRow: 25,
      lookedBack: 1,
      heldTop: 0,
    });
    await keepMet(ME, await load());
    expect(kept.asked[0].p_faces).toEqual(["deer", "otter", "lynx"]);
  });
});

it("only a rise to Gold is worth looking again for", () => {
  const move = (from: number, to: number) =>
    ({ skillId: "x", skill: "x", from, to }) as NonNullable<
      Parameters<typeof reachedGold>[0]
    >["level"];
  expect(reachedGold({ level: move(2, 3) })).toBe(true);
  expect(reachedGold({ moves: [move(1, 2)!, move(3, 4)!] })).toBe(true);
  expect(reachedGold({ level: move(1, 2) })).toBe(false);
  expect(reachedGold({ moves: [move(4, 3)!] })).toBe(false);
  expect(reachedGold(undefined)).toBe(false);
});
