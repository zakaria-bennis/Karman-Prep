// A plan that could not be read is not a plan that ended: nothing is saved on it, for `lapsed_day` ends a paying
// student's guarantee for good. Invented student (src/test/memory-student.ts, whose Pro is paid, 50 days in).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memoryStudent } from "@/test/memory-student";
import { memorySupabase } from "@/test/memory-supabase";

const state = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => state.client }));

import { loadProGuarantee, lockStartFromReport, markProLapse, sendClaim } from "./store";

const ME = "user_invented_busy";
const now = new Date();
const DAY = 86_400_000;

/** The student's database, with the first `times` reads of a table failing. */
function open(table: string, times: number, change: (t: ReturnType<typeof memoryStudent>) => void) {
  const tables = memoryStudent({ nowMs: now.getTime() });
  change(tables);
  let asked = 0;
  const db = memorySupabase(tables, { fails: (t) => t === table && asked++ < times });
  state.client = db.client;
  return { start: () => db.tables.pro_guarantees[0], writes: () => db.stats.writes };
}
const same = () => undefined;
const ended = (t: ReturnType<typeof memoryStudent>) =>
  void (t.subscriptions[0].status = "canceled");

beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => undefined));

describe("while the plan cannot be read", () => {
  it.each(["subscriptions", "plan_grants"])("a visit saves nothing (%s)", async (table) => {
    const { start, writes } = open(table, 99, same);
    const view = await loadProGuarantee(ME, now);
    expect(writes()).toEqual([]);
    expect(start()).toMatchObject({ lapsed_day: null, pro_ended_day: null });
    // it shows as it last stood
    expect(view).toMatchObject({ covered: true, planUnread: true });
    expect(view.standing.phase).not.toBe("lapsed");
  });

  it("nor once the 90 days are over", async () => {
    const { start, writes } = open("subscriptions", 99, same);
    await loadProGuarantee(ME, new Date(now.getTime() + 60 * DAY));
    expect(writes()).toEqual([]);
    expect(start().pro_ended_day).toBeNull();
  });

  it("nor does Stripe's word that a plan ended", async () => {
    const { writes } = open("subscriptions", 99, ended);
    expect(await markProLapse(ME, now)).toBe(false);
    expect(writes()).toEqual([]);
  });

  it("no claim is taken", async () => {
    const { writes } = open("subscriptions", 99, same);
    const sent = await sendClaim(ME, { reportId: "r", remedy: "refund" }, now);
    expect(sent).toEqual({ ok: false, why: "save" });
    expect(writes()).toEqual([]);
  });
});

it("one failed read is tried again", async () => {
  open("subscriptions", 1, same);
  expect((await loadProGuarantee(ME, now)).planUnread).toBeUndefined();
});

it("a plan read as ended is still a gap, on a visit and from Stripe", async () => {
  const visit = open("none", 0, ended);
  await loadProGuarantee(ME, now);
  expect(visit.start().lapsed_day).not.toBeNull();
  const stripe = open("none", 0, ended);
  expect(await markProLapse(ME, now)).toBe(true);
  expect(stripe.start().lapsed_day).not.toBeNull();
});

it("no second start is saved when the first one, or a claim, could not be read", async () => {
  for (const table of ["pro_guarantees", "pro_guarantee_claims"]) {
    const { writes } = open(table, 99, (t) => {
      t.score_reports[0].read_test_date = now.toISOString().slice(0, 10);
      t.score_reports[0].created_at = now.toISOString();
      if (table === "pro_guarantee_claims") t.pro_guarantees[0].voided_at = now.toISOString();
    });
    const report = memoryStudent({ nowMs: now.getTime() }).score_reports[0].id as string;
    await lockStartFromReport(report, { now }).catch(() => "none");
    expect(writes()).toEqual([]);
  }
});
