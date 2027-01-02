// A challenge answer over its own address: another site's page is refused, and the action's answer comes back
// as it is. Invented ids only.
import { beforeEach, expect, it, vi } from "vitest";

const submit = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/app/learn/play-actions", () => ({ actionAnswerChallenge: submit }));

import { POST } from "./route";

const body = { subject: "math", day: "2026-12-08", questionId: "q1", answer: "A" };
const post = (origin: string) =>
  POST(
    new Request("http://karman.test/api/play/challenge", {
      method: "POST",
      headers: { host: "karman.test", origin },
      body: JSON.stringify(body),
    })
  );

beforeEach(() => submit.mockReset().mockResolvedValue({ ok: true, value: { review: {} } }));

it("hands the answer on and gives back what was graded", async () => {
  const res = await post("https://karman.test");
  expect(submit).toHaveBeenCalledExactlyOnceWith(body);
  expect(await res.json()).toEqual({ ok: true, value: { review: {} } });
});

it("refuses another site's page", async () => {
  expect((await post("https://x.test")).status).toBe(403);
  expect(submit).not.toHaveBeenCalled();
});
