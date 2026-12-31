// How many mistakes are left is counted from every answer, by the review's own rule, however long the student
// has practiced; and the log's older sittings come a page at a time, all of them, each once. Made-up student.
import { beforeAll, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import { MADE_UP, memoryStudent } from "@/test/memory-student";

const now = Date.now();
const state = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => state.client }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: MADE_UP.clerkId }) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

import { fromReal, type RealSitting } from "@/app/dashboard/student/_portal/mistakeLogData";
import { missedQuestions } from "@/lib/play/server/missed";
import { SKILLS72 } from "@/lib/skills/ids72";
import { studentContextFor } from "@/lib/student/context";
import type { SittingsRead } from "./data";
import { loadPortalData } from "./load";
import { MAX_EXAMS, MAX_QUESTIONS, readSittings, type Earlier } from "./mistakes";
import { ledgerOf } from "./still-missed";

let read: SittingsRead;
let tables: ReturnType<typeof memoryStudent>;
beforeAll(async () => {
  tables = memoryStudent({ nowMs: now, days: 137 });
  state.client = memorySupabase(tables).client;
  const ctx = (await studentContextFor(MADE_UP.clerkId, false))!;
  read = await (await loadPortalData(ctx, undefined, { sittings: "later" })).sittingsLater!;
}, 60_000);

describe("the mistakes left to fix", () => {
  it("are every one the review would ask, not only those of the newest sittings", async () => {
    expect(tables.quiz_run_responses.length).toBeGreaterThan(MAX_QUESTIONS * 2);
    const { left } = ledgerOf(read.mistakes!, () => true);
    const review = await missedQuestions(MADE_UP.clerkId);
    const twice = review.filter((m) => (m.times ?? 1) > 1).map((m) => m.questionId);
    expect(read.mistakes!.left.flatMap((m) => (m.twice ? m.id : [])).sort()).toEqual(twice.sort());
    expect([...left].sort()).toEqual(review.map((m) => m.questionId).sort());
    const sent = new Set(read.sittings.flatMap((s) => s.asked.map((q) => q.questionId)));
    expect(left.some((id) => !sent.has(id))).toBe(true);
  });

  it("mark each miss shown: left, or put right", () => {
    const left = new Set(read.mistakes!.left.map((m) => m.id));
    const misses = fromReal(read.sittings, undefined, read.mistakes)
      .flatMap((s) => s.asked)
      .filter((q) => q.fixed !== undefined);
    expect(misses.length).toBeGreaterThan(0);
    for (const q of misses) expect(q.fixed).toBe(!left.has(q.questionId!));
  });

  it("count by skill, and one answered right just now moves to fixed", () => {
    const all = ledgerOf(read.mistakes!, () => true);
    const bySkill = new Set(read.mistakes!.left.map((m) => m.skill));
    let sum = 0;
    for (const skill of bySkill)
      sum += ledgerOf(read.mistakes!, (m) => m.skill === skill).left.length;
    expect(sum).toBe(all.left.length);
    const after = ledgerOf(read.mistakes!, () => true, new Set([all.left[0]]));
    expect(after).toEqual({ left: all.left.slice(1), fixed: all.fixed + 1 });
  });
});

describe("the sittings before the first page", () => {
  it("all come, a light page at a time, each once and none left out", async () => {
    // the log leaves out a question with no skill: here every one has its own
    const tagged = new Set(tables.question_skills72.map((t) => t.question_id));
    const client = memorySupabase({
      ...tables,
      question_skills72: [
        ...tables.question_skills72,
        ...tables.quiz_questions
          .filter((q) => !tagged.has(q.id))
          .map((q) => ({ question_id: q.id, skill_id: SKILLS72[0].id })),
      ],
    }).client;
    const seen: RealSitting[] = [];
    let before: Earlier | undefined;
    let pages = 0;
    for (;;) {
      const draw = await readSittings(client as never, MADE_UP.clerkId, before);
      expect(draw.failed).toBe(false);
      const page = draw(() => 0, "America/Chicago");
      expect(page.filter((s) => s.id.startsWith("e:")).length).toBeLessThanOrEqual(MAX_EXAMS);
      const asked = page.filter((s) => !s.id.startsWith("e:")).map((s) => s.asked.length);
      // the last sitting may pass the mark
      expect(asked.slice(0, -1).reduce((a, b) => a + b, 0)).toBeLessThan(MAX_QUESTIONS);
      seen.push(...page);
      pages++;
      if (!draw.earlier) break;
      before = draw.earlier;
      expect(pages).toBeLessThan(40);
    }
    expect(pages).toBeGreaterThan(2);
    const ids = seen.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    const some = (table: string, key: string) =>
      new Set(tables[table].map((r) => r[key] as string));
    const has = {
      r: some("quiz_run_responses", "run_id"),
      c: some("catalog_practice_responses", "session_id"),
      d: some("daily_challenge_answers", "day"),
      e: new Set(tables.exam_sittings.filter((x) => x.completed_at).map((x) => x.id as string)),
    };
    for (const [kind, all] of Object.entries(has))
      expect([kind, ids.filter((id) => id.startsWith(`${kind}:`)).length]).toEqual([
        kind,
        all.size,
      ]);
  }, 60_000);
});
