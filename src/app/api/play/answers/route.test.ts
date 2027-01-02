// Keeping a timed section's answers (reliability A10): who may, what is refused for good, and what the
// browser sends again. The keeping itself is run-picks.pg.test.ts. Invented ids only.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ student: vi.fn(), rpc: vi.fn(), run: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/play/server/student-id", () => ({ studentId: m.student }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({ rpc: m.rpc }) }));

vi.mock("@/lib/assembler/run-store", () => ({ getOwnedRun: m.run }));

import { POST } from "./route";

const RUN = "00000000-0000-4000-8000-0000000000f1";
const Q = "00000000-0000-4000-8000-0000000000a1";
const at = "2026-12-12T15:05:00.000Z";
const one = (answer: string | null) => ({ questionId: Q, answer, at });
const post = (body: unknown, headers: Record<string, string> = {}) =>
  POST(
    new Request("http://karman.test/api/play/answers", {
      method: "POST",
      headers: { host: "karman.test", ...headers },
      body: JSON.stringify(body),
    })
  );

beforeEach(() => {
  m.student.mockReset().mockResolvedValue("kid");
  m.rpc.mockReset().mockResolvedValue({ data: true, error: null });
  m.run.mockReset().mockResolvedValue({ completedAt: at, form: {} });
});

// taken for a round that was over, a time trial begun on a dead line was closed with every answer in it
it("a round whose Start was not heard yet is not over: its answers are sent again", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  m.run.mockResolvedValue({ completedAt: null, form: { waiting: true } });
  expect((await post({ runId: RUN, answers: [one("A")] })).status).toBe(425);
  // heard in between
  m.run.mockResolvedValue({ completedAt: null, form: {} });
  m.rpc
    .mockReset()
    .mockResolvedValueOnce({ data: false, error: null })
    .mockResolvedValue({ data: true, error: null });
  expect((await post({ runId: RUN, answers: [one("A")] })).status).toBe(200);
  // set aside
  m.rpc.mockReset().mockResolvedValue({ data: false, error: null });
  m.run.mockResolvedValue({ completedAt: null, scope: "abandoned:x", form: { waiting: true } });
  expect((await post({ runId: RUN, answers: [one("A")] })).status).toBe(409);
});

it("keeps the student's own answers, one row a question, and says nothing about them", async () => {
  const res = await post({ runId: RUN, answers: [one("A"), one(" B ")] });
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ ok: true });
  expect(m.rpc).toHaveBeenCalledWith("save_run_picks", {
    p_student: "kid",
    p_run: RUN,
    p_rows: [{ question_id: Q, answer: "B", answered_at: at }],
    p_grace_seconds: 5,
  });
});

it("refuses another site's page, a bad body, and a visitor", async () => {
  expect(
    (await post({ runId: RUN, answers: [one("A")] }, { origin: "https://x.test" })).status
  ).toBe(403);
  expect((await post({ runId: RUN, answers: [] })).status).toBe(400);
  m.student.mockRejectedValue(new Error("Student access required"));
  expect((await post({ runId: RUN, answers: [one("A")] })).status).toBe(401);
  expect(m.rpc).not.toHaveBeenCalled();
});

it("a section that is over is refused for good; a failed write is for sending again", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  expect((await post({ runId: RUN, answers: [one("A")] })).status).toBe(409);
  const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.rpc.mockResolvedValue({ data: null, error: { message: "down" } });
  expect((await post({ runId: RUN, answers: [one("A")] })).status).toBe(500);
  quiet.mockRestore();
});
