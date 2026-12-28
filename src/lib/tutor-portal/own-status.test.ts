// An outside tutor's status is written only for a student who is theirs now.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ teaches: true, claim: vi.fn(async () => true), write: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return {
    createAdminClient: () => memorySupabase({ users: [{ id: "kid", clerk_id: "c_kid" }] }).client,
  };
});
vi.mock("./access", () => ({ mayTeach: async () => m.teaches }));
vi.mock("./own-sessions", () => ({
  ownSessionById: async () => ({
    ...{ studentId: "kid", start: "2026-12-01T10:00:00Z", end: "2026-12-01T11:00:00Z" },
    ...{ minutes: 60, written: null },
  }),
  ownTranscript: async () => "We did circles.",
  claimOwnStatus: m.claim,
  keepOwnStatus: async () => {},
}));
vi.mock("./code-status", () => ({
  codeStatusInput: () => ({}),
  coveredSkills: () => [],
  homeworkFor: () => ({ picks: [] }),
}));
vi.mock("./student", () => ({ loadStudentView: async () => ({}) }));
vi.mock("./status-ai", () => ({ writeStatus: m.write }));
import { writeOwnStatus } from "./own-status";
import type { TutorCaller } from "./access";

const tutor = { userId: "t", name: "T", zone: "America/Chicago" } as TutorCaller;
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("ANTHROPIC_API_KEY", "synthetic-not-a-key");
  m.write.mockResolvedValue({ text: "Kid worked on circles." });
});

it("is written for their own student", async () => {
  m.teaches = true;
  expect(await writeOwnStatus(tutor, "s1")).toBe("Kid worked on circles.");
});

it("is not written, and its one turn is not used, once the student has left", async () => {
  m.teaches = false;
  expect(await writeOwnStatus(tutor, "s1")).toBeNull();
  expect(m.claim).not.toHaveBeenCalled();
  expect(m.write).not.toHaveBeenCalled();
});
