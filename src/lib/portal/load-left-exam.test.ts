// An exam left until its time ran out is over by the time the student's own portal is drawn: Today once called
// it due for days, without its score, until the Exams page was opened. Invented ids only.
import { beforeEach, describe, expect, it, vi } from "vitest";

const STUDENT = "user_invented_student";
const m = vi.hoisted(() => ({ rows: {} as Record<string, unknown[]> }));
const endLeft = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/exams/end-left", () => ({ endLeftExams: endLeft }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase(m.rows as never).client };
});

import { startPortalReads } from "./load";

const left = {
  id: "00000000-0000-4000-8000-00000000e001",
  student_id: STUDENT,
  form: 11,
  started_at: "2026-12-20T15:00:00Z",
  completed_at: null as string | null,
  coins: 0,
  result: null as unknown,
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.rows = { exam_sittings: [{ ...left }] };
  endLeft.mockReset().mockImplementation(async () => {
    m.rows.exam_sittings = [
      { ...left, completed_at: "2026-12-20T17:14:00Z", result: { total: 1150 } },
    ];
    return true;
  });
});

describe("an exam left until its time ran out", () => {
  it("is ended before the student's own page reads the exams", async () => {
    const reads = startPortalReads(STUDENT, Date.now(), true);
    expect((await reads.exams).map((e) => e.completed_at)).toEqual(["2026-12-20T17:14:00Z"]);
    expect(endLeft).toHaveBeenCalledExactlyOnceWith(
      STUDENT,
      [expect.objectContaining({ id: left.id })],
      expect.any(Date)
    );
  });

  it("is written by nobody else's view, and is simply not there", async () => {
    expect(await startPortalReads(STUDENT).exams).toEqual([]);
    expect(endLeft).not.toHaveBeenCalled();
  });

  it("never takes the page down when it cannot be ended", async () => {
    endLeft.mockResolvedValue(false);
    expect(await startPortalReads(STUDENT, Date.now(), true).exams).toEqual([]);
  });
});

describe("no exam left open", () => {
  it("asks for nothing more", async () => {
    m.rows.exam_sittings = [{ ...left, completed_at: "2026-12-20T17:14:00Z" }];
    expect(await startPortalReads(STUDENT, Date.now(), true).exams).toHaveLength(1);
    expect(endLeft).not.toHaveBeenCalled();
  });
});
