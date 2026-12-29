// In-memory database, an invented student.
import { expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => memorySupabase(t.tables).client,
}));
const { studentSets } = await import("./review-sets");
const ME = "student-invented";

it("a review set made before asks today's skills, each once", async () => {
  t.tables.review_sets = [
    {
      id: "set-invented",
      student_id: ME,
      week_of: "2027-01-02",
      skill_ids: ["m-radians", "m-circles", "m-triangles"],
      size: 8,
      status: "sent",
      sent_at: "2026-12-26T00:00:00Z",
    },
  ];
  const [set] = await studentSets(ME, "2026-12-27");
  expect(set.skillIds).toEqual(["m-circles", "m-triangles"]);
  expect(new Set(set.skills).size).toBe(2);
});
