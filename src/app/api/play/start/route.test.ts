import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ set: vi.fn(), trial: vi.fn() }));
vi.mock("@/app/learn/play-actions", () => ({
  actionStartSkillSet: m.set,
  actionStartTrial: m.trial,
}));

const { POST } = await import("./route");
const post = (body: unknown, origin = "https://karmanprep.com") =>
  POST(
    new Request("https://karmanprep.com/api/play/start", {
      method: "POST",
      headers: { origin, host: "karmanprep.com" },
      body: JSON.stringify(body),
    })
  );

beforeEach(() => {
  vi.clearAllMocks();
  m.set.mockResolvedValue({ ok: true, value: "set" });
  m.trial.mockResolvedValue({ ok: true, value: "trial" });
});

it("starts the activity as its action does, never cached", async () => {
  const res = await post({ kind: "set", skillId: "m-circles", aim: "harder" });
  expect(await res.json()).toEqual({ ok: true, value: "set" });
  expect(res.headers.get("cache-control")).toBe("private, no-store");
  expect(m.set).toHaveBeenCalledWith({ skillId: "m-circles", aim: "harder" });
});

it("a time trial made ready waits for Start", async () => {
  const scope = { kind: "section", section: "Math" };
  await post({ kind: "trial", scope });
  expect(m.trial).toHaveBeenCalledWith({ scope, wait: true });
});

it("refuses another site, and anything it does not know", async () => {
  expect((await post({ kind: "set", skillId: "m-circles" }, "https://evil.example")).status).toBe(
    403
  );
  expect((await post({ kind: "set", skillId: "m-circles" }, "null")).status).toBe(403);
  expect((await post({ kind: "set", skillId: "nope" })).status).toBe(400);
  expect((await post("set")).status).toBe(400);
  expect(m.set).not.toHaveBeenCalled();
});
