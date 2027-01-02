// The same answer sent twice in one moment: both requests are answered, with the same next question
// (runs.ts, run-store.ts).
import { beforeEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ error: null as { code: string } | null }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      upsert: () => ({ select: async () => ({ data: null, error: db.error }) }),
    }),
  }),
}));
import { insertResponsesReturning } from "./run-store";
import type { RunResponse } from "./run-types";

const row = { ordinal: 3, questionId: "q" } as RunResponse;
beforeEach(() => {
  db.error = null;
});

it("the second finds its place in the order taken, and is told that nothing was written", async () => {
  db.error = { code: "23505" };
  expect(await insertResponsesReturning("run", [row])).toEqual([]);
});

it("any other failure is still a failure", async () => {
  db.error = { code: "57014" };
  await expect(insertResponsesReturning("run", [row])).rejects.toThrow("could not be saved");
});
