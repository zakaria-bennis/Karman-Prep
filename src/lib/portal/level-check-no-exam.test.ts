// The 22-question level check is never counted or named as a full-length exam, on the student's pages (which
// the parent's are drawn from), in the lists about many students, or in the Sunday email. Made-up student.
import { describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import { MADE_UP, memoryStudent } from "@/test/memory-student";

const now = Date.now();
const state = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => state.client }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: MADE_UP.clerkId }) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

import { studentContextFor } from "@/lib/student/context";
import { loadScoredExams } from "./exam-scores";
import { loadPortalData } from "./load";
import { predictionOf } from "./predicted";

/** What the portal and the lists about this student say. */
async function open(exams: number) {
  const tables = memoryStudent({ nowMs: now, days: 10 });
  tables.exam_sittings = tables.exam_sittings.slice(0, exams);
  state.client = memorySupabase(tables).client;
  const data = await loadPortalData((await studentContextFor(MADE_UP.clerkId, false))!);
  const listed = (await loadScoredExams(state.client as never, [MADE_UP.clerkId], "test")).get(
    MADE_UP.clerkId
  )!;
  return { data, list: predictionOf(listed, now) };
}

describe("the level check", () => {
  it("is no exam for a student who took only it", async () => {
    const { data, list } = await open(0);
    expect(data.student.exams).toEqual([]);
    expect(data.student.now).toBe(0);
    expect(data.student.log!.some((d) => d.exam > 0)).toBe(false);
    expect(list).toEqual({ taken: 0, now: null, first: null });
    // its questions still count, on its day, the first of the record
    expect(data.student.log!.find((d) => d.questions > 0)).toBeDefined();
    const check = data.student.sittings!.filter((s) => s.mode === "check");
    expect(check.map((s) => s.name)).toEqual(["Level check"]);
    expect(data.student.sittings!.some((s) => s.mode === "exam")).toBe(false);
  }, 30_000);

  it("leaves one exam at one of two, and the lists agree with Progress after more", async () => {
    const one = await open(1);
    expect(one.data.student.exams).toHaveLength(1);
    expect(one.data.student.now).toBe(0);
    expect(one.list).toMatchObject({ taken: 1, now: null });
    const all = await open(4);
    expect(all.data.student.exams).toHaveLength(4);
    expect(all.list.now).toBe(all.data.student.now);
  }, 30_000);
});
