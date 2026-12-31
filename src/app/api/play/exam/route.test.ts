// Submitting an exam's module over its own address: who may, what is refused, and that the action's own
// answer comes back as it is. Invented ids only.
import { beforeEach, expect, it, vi } from "vitest";

const { submit, save, state, endBreak } = vi.hoisted(() => ({
  submit: vi.fn(),
  save: vi.fn(),
  state: vi.fn(),
  endBreak: vi.fn(),
}));
vi.mock("@/app/learn/exam-actions", () => ({
  actionExamSubmit: submit,
  actionExamSave: save,
  actionExamState: state,
  actionExamEndBreak: endBreak,
}));

import { POST } from "./route";

const body = { sittingId: "sitting", module: "rw1", answers: [{ answer: "A" }], timeUp: false };
const post = (sent: unknown, headers: Record<string, string> = {}) =>
  POST(
    new Request("http://karman.test/api/play/exam", {
      method: "POST",
      headers: { host: "karman.test", ...headers },
      body: JSON.stringify(sent),
    })
  );

beforeEach(() => submit.mockReset());

it("hands the module to the submit and gives back its answer", async () => {
  submit.mockResolvedValue({ ok: true, value: { stage: "break" } });
  const res = await post(body, { origin: "https://karman.test" });
  expect(submit).toHaveBeenCalledExactlyOnceWith(body);
  expect(await res.json()).toEqual({ ok: true, value: { stage: "break" } });
  submit.mockResolvedValue({ ok: false, error: "No.", kind: "state" });
  expect(await (await post(body)).json()).toEqual({ ok: false, error: "No.", kind: "state" });
});

it("refuses another site's page and a body that is no submit", async () => {
  expect((await post(body, { origin: "https://x.test" })).status).toBe(403);
  expect((await post({ sittingId: "sitting" })).status).toBe(400);
  expect((await post(null)).status).toBe(400);
  expect(submit).not.toHaveBeenCalled();
});

it("a page going away saves its answers and submits nothing", async () => {
  save.mockResolvedValue({ ok: true, value: { saved: 1 } });
  const res = await post({ sittingId: "sitting", module: "rw1", answers: [], save: true });
  expect(save).toHaveBeenCalledExactlyOnceWith({
    sittingId: "sitting",
    module: "rw1",
    answers: [],
  });
  expect(submit).not.toHaveBeenCalled();
  expect(await res.json()).toEqual({ ok: true, value: { saved: 1 } });
});

it("reads where the exam is, and ends its break, each by its own action", async () => {
  state.mockResolvedValue({ ok: true, value: { stage: "break" } });
  endBreak.mockResolvedValue({ ok: true, value: { stage: "module" } });
  const read = await post({ form: 3, read: true });
  expect(state).toHaveBeenCalledExactlyOnceWith({ form: 3 });
  expect(await read.json()).toEqual({ ok: true, value: { stage: "break" } });
  const ended = await post({ sittingId: "sitting", endBreak: true });
  expect(endBreak).toHaveBeenCalledExactlyOnceWith({ sittingId: "sitting" });
  expect(await ended.json()).toEqual({ ok: true, value: { stage: "module" } });
  expect(submit).not.toHaveBeenCalled();
});
