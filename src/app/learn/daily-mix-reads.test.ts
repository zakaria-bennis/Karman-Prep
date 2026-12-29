// The Daily 10 in the portal reads every answer once (data audit review, 2026-12-04): the reads
// actionDailyMix starts go to both the levels and the ten. Every read is a stub. Invented ids only.
import { describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  reads: {
    practice: Promise.resolve([]),
    runs: Promise.resolve([]),
    saved: Promise.resolve(new Map()),
  },
  started: vi.fn(),
  levels: vi.fn(),
  open: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  const db = memorySupabase({}).client;
  return { createAdminClient: () => db };
});
vi.mock("@/lib/play/server/student-id", () => ({
  starting: async () => ({ id: "synthetic_a", allowed: Promise.resolve() }),
}));
vi.mock("@/lib/student/skill-levels-server", async (real) => ({
  ...(await real<typeof import("@/lib/student/skill-levels-server")>()),
  startAnswerReads: m.started,
}));
vi.mock("@/lib/play/server/levels72", async (real) => ({
  ...(await real<typeof import("@/lib/play/server/levels72")>()),
  loadLevels72: m.levels,
}));
vi.mock("@/lib/assembler/runs", async (real) => ({
  ...(await real<typeof import("@/lib/assembler/runs")>()),
  openDailyTenRun: m.open,
}));
vi.mock("@/lib/play/server/pool72", () => ({ skills72Of: async () => new Map() }));

import { actionDailyMix } from "./play-actions";

describe("the portal's Daily 10", () => {
  it("hands one set of answer reads to the levels and the ten", async () => {
    m.started.mockReturnValue(m.reads);
    m.levels.mockResolvedValue({ levels: new Map(), stored: new Map() });
    m.open.mockResolvedValue({
      view: { runId: "run-today" },
      run: { id: "run-today", form: { sections: [{ questionIds: [] }] }, snapshots: [] },
    });
    const r = await actionDailyMix();
    expect(r.ok).toBe(true);
    expect(m.started).toHaveBeenCalledTimes(1);
    expect(m.levels.mock.calls[0][2]).toBe(m.reads);
    expect(m.open.mock.calls[0][1]).toBe(m.reads);
    // and the ten aims by the levels read here, never by a second read of them
    expect(await m.open.mock.calls[0][3]).toBe(await m.levels.mock.results[0].value);
  });

  it("a short Daily 10 shows the timed-out start's words, not 'Try another skill'", async () => {
    const { ShortDailyBankError } = await import("@/lib/assembler/daily-ten-bank");
    const { StartTimeoutError } = await import("@/lib/perf/start-timing");
    m.started.mockReturnValue(m.reads);
    m.levels.mockResolvedValue({ levels: new Map(), stored: new Map() });
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    m.open.mockRejectedValueOnce(new ShortDailyBankError());
    const short = await actionDailyMix();
    m.open.mockRejectedValueOnce(new StartTimeoutError());
    const late = await actionDailyMix();
    expect(short).toEqual({
      ok: false,
      error: "We could not finish that. Your saved answers are safe. Try again.",
    });
    expect(short).toEqual(late);
    quiet.mockRestore();
  });
});
