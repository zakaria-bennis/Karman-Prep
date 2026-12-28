// The two requests that wait on the AI: /api/play/ask and /api/play/work.
import { beforeEach, expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({
  student: vi.fn(async (): Promise<string | null> => "me"),
  ask: vi.fn(async (..._: unknown[]): Promise<unknown> => ({ ok: true, reply: "6", left: 2 })),
  check: vi.fn(async (..._: unknown[]): Promise<unknown> => ({ ok: true })),
  allowed: true,
}));
vi.mock("@/lib/play/server/student-id", () => ({ studentId: h.student }));
vi.mock("@/lib/security/rate-limit", () => ({ withinLimit: async () => h.allowed }));
vi.mock("@/lib/question-ask/ask", () => ({ askAboutQuestion: h.ask }));
vi.mock("@/lib/question-ask/model", async () => {
  const { z } = await import("zod");
  return { askInput: z.object({ q: z.string() }) };
});
vi.mock("@/lib/quiz/check-work/work", async () => {
  const { z } = await import("zod");
  return { checkStudentWork: h.check, workInput: z.object({ q: z.string() }) };
});
import { POST as ask } from "./route";
import { POST as work } from "../work/route";

const AT = "https://karmanprep.com/api/play/ask";
const req = (body = '{"q":"1"}', headers: Record<string, string> = {}) =>
  new Request(AT, { method: "POST", body, headers });
const quiet = vi.spyOn(console, "error").mockImplementation(() => {});

beforeEach(() => {
  h.allowed = true;
  h.ask.mockClear();
  h.check.mockClear();
  quiet.mockClear();
});

it.each([
  ["a question", ask, h.ask],
  ["a check", work, h.check],
])(
  "%s is for the signed-in student, from our own pages, in its own form",
  async (_, post, does) => {
    expect((await post(req())).status).toBe(200);
    expect(does).toHaveBeenCalledWith("me", { q: "1" });
    does.mockClear();
    expect((await post(req(undefined, { origin: "https://elsewhere.com" }))).status).toBe(403);
    expect((await post(req("{}"))).status).toBe(400);
    expect((await post(req("not json"))).status).toBe(400);
    h.student.mockResolvedValueOnce(null);
    expect((await post(req())).status).toBe(403);
    h.allowed = false;
    expect((await post(req())).status).toBe(429);
    expect(does).not.toHaveBeenCalled();
  }
);

it("names an error without what the student wrote, and refuses a page too large to read", async () => {
  h.ask.mockRejectedValueOnce(new Error("my words"));
  const res = await ask(req());
  expect([res.status, await res.json()]).toEqual([500, { ok: false, why: "error" }]);
  expect(JSON.stringify(quiet.mock.calls)).not.toContain("my words");
  expect((await work(req(undefined, { "content-length": "2000000" }))).status).toBe(413);
  expect(h.check).not.toHaveBeenCalled();
});
