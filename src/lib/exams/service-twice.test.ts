import { expect, it, vi } from "vitest";
import type { SittingRecord } from "./store";

// The last part sent twice at the same time (two presses, or sent again because no answer came): both get the
// result, and it is saved once. One of the two was told "This exam could not be loaded" until 2027-01-01. Invented ids.
const m = vi.hoisted(() => ({
  sitting: null as unknown,
  saved: 0,
  /** Scoring waits here, so the other submit comes in between the closed part and the saved score. */
  hold: null as unknown as Promise<void>,
  letGo: () => {},
}));
const now = () => m.sitting as SittingRecord;
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("no database in tests");
  },
}));
vi.mock("@/lib/portal/characters-kept", () => ({ rememberSoon: () => undefined }));
vi.mock("./history", async (original) => ({
  ...(await original<object>()),
  examHistory: async () => ({ others: [], last: null }),
}));
vi.mock("./store", async (original) => ({
  ...(await original<object>()),
  sittingById: async () => structuredClone(m.sitting),
  readResponses: async () => [],
  writeResponses: async () => undefined,
  saveOpenAnswers: async () => ({ state: "saved", saved: 0 }),
  skill72Tags: async () => new Map(),
  completePicks: async () => undefined,
  paceNorms: async () => (await m.hold, new Map()),
  savePlan: async (_: string, from: { rev: number }, to: object) => {
    if (now().plan.rev !== from.rev) return false;
    m.sitting = { ...now(), plan: { ...to, rev: from.rev + 1 } };
    setTimeout(m.letGo, 50);
    return true;
  },
  completeSitting: async (_: string, result: { completedAt: string }, coins: number) => {
    if (now().completedAt) return;
    m.saved++;
    m.sitting = { ...now(), result, coins, completedAt: result.completedAt };
  },
}));
vi.mock("./questions", async (original) => ({
  ...(await original<object>()),
  loadExamQuestions: async () => new Map(),
}));

import { submitModule } from "./service";

const ID = "00000000-0000-4000-8000-00000000e001";
const part = (key: string, startedAt: string, endedAt: string | null) => ({
  ...{ key, kind: key.endsWith("1") ? "module1" : "easier", questionIds: [], trialIds: [] },
  ...{ seconds: 1920, startedAt, endedAt },
});
const t = (time: string) => `2026-12-12T${time}:00.000Z`;

it("gives both the result, and saves it once", async () => {
  m.hold = new Promise((done) => (m.letGo = done));
  m.sitting = {
    ...{ id: ID, studentId: "student", form: 3, timeZone: "America/Chicago", openedBy: "window" },
    ...{ startedAt: t("15:00"), completedAt: null, result: null, coins: 0 },
    plan: {
      ...{ version: 1, rev: 3, form: 3, level: "standard", accommodation: 1 },
      breakEndsAt: t("16:14"),
      modules: [
        part("rw1", t("15:00"), t("15:32")),
        part("rw2", t("15:32"), t("16:04")),
        part("m1", t("16:14"), t("16:46")),
        part("m2", t("16:46"), null),
      ],
    },
  };
  const send = () =>
    submitModule({
      ...{ studentId: "student", userId: null, sittingId: ID, module: "m2", answers: [] },
      now: new Date(t("17:00")),
    });
  const both = await Promise.all([send(), send()]);
  expect(both.map((x) => x.view.stage)).toEqual(["done", "done"]);
  expect(m.saved).toBe(1);
});
