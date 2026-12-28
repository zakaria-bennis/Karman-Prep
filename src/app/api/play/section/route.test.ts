// Handing in a timed section over its own address: who may, what is refused, and that the action's own
// answer comes back as it is. Invented ids only.
import { beforeEach, expect, it, vi } from "vitest";

const submit = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/app/learn/quiz-run-actions", () => ({ actionSubmitRunSection: submit }));

import { POST } from "./route";

const ID = "00000000-0000-4000-8000-0000000000a1";
const body = { runId: ID, sectionKey: "m1", answers: { [ID]: "A" }, seconds: 90 };
const post = (sent: unknown, headers: Record<string, string> = {}) =>
  POST(
    new Request("http://karman.test/api/play/section", {
      method: "POST",
      headers: { host: "karman.test", ...headers },
      body: JSON.stringify(sent),
    })
  );

beforeEach(() => submit.mockReset());

it("hands the section to the submit and gives back its answer", async () => {
  submit.mockResolvedValue({ ok: true, value: { id: ID } });
  const res = await post(body, { origin: "https://karman.test" });
  expect(submit).toHaveBeenCalledExactlyOnceWith(body);
  expect(await res.json()).toEqual({ ok: true, value: { id: ID } });
  submit.mockResolvedValue({ ok: false, error: "No more.", limit: true });
  expect(await (await post(body)).json()).toEqual({ ok: false, error: "No more.", limit: true });
});

it("refuses another site's page and a body that is no section", async () => {
  expect((await post(body, { origin: "https://x.test" })).status).toBe(403);
  expect((await post({ runId: ID })).status).toBe(400);
  expect((await post({ ...body, seconds: -1 })).status).toBe(400);
  expect((await post(null)).status).toBe(400);
  expect(submit).not.toHaveBeenCalled();
});
