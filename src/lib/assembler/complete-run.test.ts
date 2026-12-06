// A run is finished once: a second request finishing it (two tabs sending the last answers at once)
// writes nothing over its result (coin follow-ups, 2026-12-05). In-memory database. Invented ids.
import { describe, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase(t.tables).client };
});

import { completeRun } from "./run-store";

describe("finishing a run", () => {
  it("writes the result only while the run is open", async () => {
    t.tables = {
      quiz_runs: [
        { id: "invented-run", student_id: "synthetic_a", completed_at: null, result: null },
      ],
    };
    const first = { right: 1, total: 1, sections: [], skills: [], tokens: 0 };
    expect(await completeRun("invented-run", "synthetic_a", "2026-12-05T10:00:00Z", first)).toBe(
      true
    );
    // a Second chance or a payment changes the finished result
    (t.tables.quiz_runs[0].result as { rev?: number }).rev = 1;
    const second = { ...first, right: 0 };
    expect(await completeRun("invented-run", "synthetic_a", "2026-12-05T10:00:01Z", second)).toBe(
      false
    );
    expect(t.tables.quiz_runs[0]).toMatchObject({
      completed_at: "2026-12-05T10:00:00Z",
      result: { right: 1, rev: 1 },
    });
  });
});
