// What the Sunday email says a predicted score rose by: from the exams there were at last Sunday's email, so
// an exam finished later that same evening is told in this one, not in neither. Made-up student.
import { beforeEach, expect, it, vi } from "vitest";
import type { ScoredExam } from "@/lib/portal/predicted";

const exams = vi.hoisted(() => ({ list: [] as unknown[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/portal/exam-scores", () => ({
  loadScoredExams: async (_db: unknown, ids: string[]) => new Map([[ids[0], exams.list]]),
}));
vi.mock("@/lib/progress-glance/server", () => ({ loadPracticeActivity: async () => new Map() }));
vi.mock("@/lib/skills/moves-server", () => ({ readMoves: async () => [] }));
vi.mock("@/lib/tutor-portal/findings-server", () => ({ loadFindings: async () => null }));
import { memorySupabase } from "@/test/memory-supabase";
import type { Run } from "./kit";
import { weekOf } from "./week";

// Sunday, 6 pm Central
const now = new Date("2026-12-28T00:00:00Z");
const exam = (at: string, total: number): ScoredExam => ({ at, total });
let n = 0;
const week = () =>
  weekOf(
    { db: memorySupabase({}).client, now } as unknown as Run,
    { id: `u${++n}`, clerk_id: `c${n}`, time_zone: "America/Chicago" } as Parameters<
      typeof weekOf
    >[1]
  );
beforeEach(() => {
  exams.list = [exam("2026-12-05T18:00:00Z", 1100), exam("2026-12-12T18:00:00Z", 1150)];
});

it("tells of an exam finished after last Sunday's email, the same evening", async () => {
  exams.list.push(exam("2026-12-21T03:00:00Z", 1200));
  expect(await week()).toMatchObject({ score: 1200, moved: 50 });
});

it("does not tell again of one finished before it", async () => {
  exams.list.push(exam("2026-12-20T20:00:00Z", 1200));
  expect(await week()).toMatchObject({ score: 1200, moved: 0 });
});
