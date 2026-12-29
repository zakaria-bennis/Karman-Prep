// In-memory database, an invented student.
import { describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => memorySupabase(t.tables).client,
}));
const { findOpenRun } = await import("@/lib/assembler/run-store");
const { scopesBefore } = await import("./scopes-before");
const ME = "student-invented";

describe("a run begun on a skill that has ended", () => {
  it("is looked for under every name its scope has had", () => {
    expect(scopesBefore("set72:m-circles")).toEqual(["set72:m-circles", "set72:m-radians"]);
    expect(scopesBefore("review:m-circles")).toContain("review:m-radians");
    expect(scopesBefore("trial:skill:m-circles")).toContain("trial:skill:m-radians");
    // kept in order, as the trial kept them
    expect(scopesBefore("trial:skills:m-circles+m-percentages")).toContain(
      "trial:skills:m-percentages+m-radians"
    );
    for (const same of ["review:log", "set72:m-triangles", "endless:section:Math", "2026-12-27"])
      expect(scopesBefore(same)).toEqual([same]);
  });

  it("is found, and so is finished rather than begun again", async () => {
    t.tables.quiz_runs = [
      {
        id: "00000000-0000-4000-8000-000000000001",
        student_id: ME,
        kind: "practice-set",
        scope: "set72:m-radians",
        form: { sections: [] },
        run_key: "main",
        snapshots: [{}],
        sequence: [],
        started_at: "2026-12-26T00:00:00Z",
        completed_at: null,
        result: null,
      },
    ];
    const open = await findOpenRun(ME, "practice-set", scopesBefore("set72:m-circles"));
    expect(open?.id).toBe("00000000-0000-4000-8000-000000000001");
  });
});
