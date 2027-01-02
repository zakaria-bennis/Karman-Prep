// An answer over its own address: who may, what is refused, and that the action's own answer comes back as it
// is. Invented ids only.
import { beforeEach, expect, it, vi } from "vitest";

const submit = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/app/learn/quiz-run-actions", () => ({ actionAnswerRunQuestion: submit }));

import { POST } from "./route";

const ID = "00000000-0000-4000-8000-0000000000a1";
const body = { runId: ID, questionId: ID, answer: "A", seconds: 9, usedHint: false };
const post = (sent: unknown, headers: Record<string, string> = {}) =>
  POST(
    new Request("http://karman.test/api/play/answer", {
      method: "POST",
      headers: { host: "karman.test", ...headers },
      body: JSON.stringify(sent),
    })
  );

beforeEach(() => submit.mockReset());

it("hands the answer on and gives back what was graded", async () => {
  submit.mockResolvedValue({ ok: true, value: { review: {} } });
  const res = await post(body, { origin: "https://karman.test" });
  expect(submit).toHaveBeenCalledExactlyOnceWith(body);
  expect(await res.json()).toEqual({ ok: true, value: { review: {} } });
});

it("refuses another site's page and a body that is no answer", async () => {
  expect((await post(body, { origin: "https://x.test" })).status).toBe(403);
  expect((await post({ runId: ID })).status).toBe(400);
  expect((await post(null)).status).toBe(400);
  expect(submit).not.toHaveBeenCalled();
});
