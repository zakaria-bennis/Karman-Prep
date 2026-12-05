// One unreadable saved level row is skipped, never the rest (data audit review, 2026-12-05).
// In-memory database. Synthetic students only.
import { describe, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase(t.tables).client };
});

import { loadStoredLevels } from "./server";

const row = (skill_id: string, level: unknown) => ({
  student_id: "synthetic_levels_a",
  skill_id,
  level,
  run: 1,
  answered: 4,
  last_practiced_at: "2026-12-01T00:00:00Z",
});

describe("saved skill levels", () => {
  it("skips a bad row, keeps the rest, logs once", async () => {
    t.tables = { student_skill_levels: [row("good-a", 2), row("bad", "two"), row("good-b", 1)] };
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const levels = await loadStoredLevels("synthetic_levels_a");
    expect([...levels.keys()].sort()).toEqual(["good-a", "good-b"]);
    expect(levels.get("good-a")?.level).toBe(2);
    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});
