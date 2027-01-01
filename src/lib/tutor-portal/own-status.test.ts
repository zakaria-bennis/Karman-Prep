// An outside tutor's status is written only for a student who is theirs now.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  teaches: true,
  claim: vi.fn(async () => true),
  write: vi.fn(),
  input: vi.fn((..._: unknown[]) => ({})),
  zone: null as string | null,
  transcript: vi.fn(),
  turn: "yes",
}));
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
  ownTranscript: m.transcript,
  claimOwnStatus: m.claim,
  keepOwnStatus: async () => {},
}));
vi.mock("./code-status", () => ({
  codeStatusInput: m.input,
  homeworkFor: () => ({ picks: [] }),
}));
vi.mock("./student", () => ({
  loadStudentView: async () => ({ plan: [], code: { zone: m.zone } }),
}));
vi.mock("./status-turns", () => ({ draftTurn: async () => m.turn }));
vi.mock("./status-ai", () => ({ writeStatus: m.write }));
import { writeOwnStatus } from "./own-status";
import type { TutorCaller } from "./access";

const tutor = { userId: "t", name: "T", zone: "America/Chicago" } as TutorCaller;
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("ANTHROPIC_API_KEY", "synthetic-not-a-key");
  m.transcript.mockResolvedValue("We did circles.");
  m.write.mockResolvedValue({ text: "Kid worked on circles." });
});

it("is written for their own student", async () => {
  m.teaches = true;
  expect(await writeOwnStatus(tutor, "s1")).toBe("Kid worked on circles.");
});

it("tells its times by the family's clock, and by the tutor's while that isn't known", async () => {
  m.teaches = true;
  for (const zone of ["Asia/Kolkata", null]) {
    m.zone = zone;
    await writeOwnStatus(tutor, "s1");
    expect(m.input.mock.lastCall![1]).toMatchObject({
      zone: zone ?? "America/Chicago",
      tutorZone: "America/Chicago",
    });
  }
});

it("is not written, and its one turn is not used, once the student has left", async () => {
  m.teaches = false;
  expect(await writeOwnStatus(tutor, "s1")).toBeNull();
  expect(m.claim).not.toHaveBeenCalled();
  expect(m.write).not.toHaveBeenCalled();
});

it("waits for tomorrow, its one turn not used, once the day's AI drafts are", async () => {
  m.teaches = true;
  m.turn = "limit";
  expect(await writeOwnStatus(tutor, "s1")).toBeNull();
  expect(m.claim).not.toHaveBeenCalled();
  expect(m.write).not.toHaveBeenCalled();
});

it("waits for Zoom no longer than the tutor does, and its one turn is then not used", async () => {
  m.teaches = true;
  m.turn = "yes";
  m.transcript.mockReturnValue(new Promise(() => {}));
  vi.useFakeTimers();
  const text = writeOwnStatus(tutor, "s1", Date.now() + 20_000);
  await vi.advanceTimersByTimeAsync(20_000);
  vi.useRealTimers();
  expect(await text).toBeNull();
  expect(m.claim).not.toHaveBeenCalled();
});
