import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ prefs: {} as Record<string, unknown>, fails: false }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/portal/own-student", () => ({
  ownStudent: async () => ({ ok: true, student: { id: "u1" } }),
  portalDb: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () =>
            m.fails ? { data: null, error: { message: "down" } } : { data: { prefs: m.prefs } },
        }),
      }),
    }),
  }),
  mergePrefs: async (_: string, more: Record<string, unknown>) => {
    m.prefs = { ...m.prefs, ...more };
    return { ok: true };
  },
}));
import { actionKeepStrategy, actionStrategyLeft } from "./strategy-left-actions";

const skillId = "m-linear-functions";
const keep = (answers: (string | null)[], of = "q1") =>
  actionKeepStrategy({ skillId, left: { of, answers, index: 0 } });
const answers = async () => {
  const r = await actionStrategyLeft(skillId);
  return r.ok ? (r.left?.answers ?? null) : "unread";
};
beforeEach(() => {
  m.prefs = {};
  m.fails = false;
});

it("open in two tabs, the first answer to a question stands", async () => {
  await keep(["A", null]);
  await keep(["C", "B"]);
  expect(await answers()).toEqual(["A", "B"]);
});

it("finished, or its questions rewritten, it starts clean", async () => {
  await keep(["A", null]);
  await keep(["C", null], "q2");
  expect(await answers()).toEqual(["C", null]);
  await actionKeepStrategy({ skillId, left: null });
  await keep(["D", null], "q2");
  expect(await answers()).toEqual(["D", null]);
});

it("writes nothing over what it could not read", async () => {
  await keep(["A", null]);
  m.fails = true;
  expect(await keep(["C", null])).toEqual({ ok: false });
  m.fails = false;
  expect(await answers()).toEqual(["A", null]);
});
