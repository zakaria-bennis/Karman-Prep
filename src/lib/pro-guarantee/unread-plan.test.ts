// A plan that could not be read is not a plan that ended: nothing is saved on it, for `lapsed_day` ends a paying
// student's guarantee for good. Invented student (src/test/memory-student.ts, whose Pro is paid, 50 days in).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GUARANTEE } from "@/lib/marketing/offer";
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

/** The client as it is while a page is drawn: React answers a read asked again, word for word, with the
 *  first one's answer, unless it carries its own signal. */
function asWhileDrawing(client: { from(table: string): object }) {
  const first = new Map<string, Promise<unknown>>();
  const listen = (query: object, said: string): object =>
    new Proxy(query, {
      get(target, name: string) {
        const call = Reflect.get(target, name) as (...args: unknown[]) => unknown;
        if (name !== "then")
          return (...args: unknown[]) =>
            listen(call(...args) as object, `${said}.${name}(${JSON.stringify(args)})`);
        if (/insert|update|abortSignal/.test(said)) return call.bind(target);
        if (!first.has(said)) first.set(said, Promise.resolve(target));
        const answer = first.get(said)!;
        return answer.then.bind(answer);
      },
    });
  return { ...client, from: (table: string) => listen(client.from(table), table) };
}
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
    const sent = await sendClaim(ME, { reportId: "r" }, now);
    expect(sent).toEqual({ ok: false, why: "save" });
    expect(writes()).toEqual([]);
  });
});

describe("while the finished work cannot be read", () => {
  it.each(["quiz_runs", "exam_sittings"])(
    "it is told, and no claim is judged (%s)",
    async (table) => {
      open(table, 99, same);
      expect(await loadProGuarantee(ME, now)).toMatchObject({ covered: true, workUnread: true });
      expect(await sendClaim(ME, { reportId: "r" }, now)).toEqual({ ok: false, why: "save" });
    }
  );

  it("the portal's own read of it is told the same way", async () => {
    open("none", 0, same);
    const exams = Promise.reject(new Error("down"));
    const view = await loadProGuarantee(ME, now, { daily: Promise.resolve([]), exams });
    expect(view.workUnread).toBe(true);
    expect((await loadProGuarantee(ME, now)).workUnread).toBeUndefined();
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

describe("Pro is paid and no start is saved", () => {
  const day = (daysAgo: number) =>
    new Date(now.getTime() - daysAgo * DAY).toISOString().slice(0, 10);
  const TOO_OLD = GUARANTEE.baselineMonths * 31 + 10;
  /** The student's one starting report, changed, with no start saved from it. */
  const sent = (report: Record<string, unknown>) =>
    open("none", 0, (t) => {
      t.pro_guarantees.length = 0;
      Object.assign(t.score_reports[0], report);
    });
  const phase = async () => (await loadProGuarantee(ME, now)).standing.phase;

  it("a report from an SAT too long ago does not wait for good: another can be sent", async () => {
    for (const review_verdict of [null, "real"]) {
      const { writes } = sent({ read_test_date: day(TOO_OLD), review_verdict });
      expect(await phase()).toBe("no-start");
      expect(writes()).toEqual([]);
    }
  });

  it("one nobody has read yet is still in review", async () => {
    sent({ read_total: null, read_test_date: null, review_verdict: null });
    expect(await phase()).toBe("review");
  });

  it("one that counts, sent before Pro was bought, starts the guarantee", async () => {
    const { start } = sent({ read_test_date: day(70), review_verdict: null });
    expect((await loadProGuarantee(ME, now)).standing.phase).not.toMatch(/no-start|review/);
    expect(start()).toMatchObject({ start_score: 1100, student_clerk_id: ME });
  });

  it("and shows as started on that very visit", async () => {
    sent({ read_test_date: day(70), review_verdict: null });
    state.client = asWhileDrawing(state.client as { from(table: string): object });
    expect((await loadProGuarantee(ME, now)).standing.phase).not.toMatch(/no-start|review/);
  });

  it("nothing starts for a student who does not pay for Pro", async () => {
    const { writes } = open("none", 0, (t) => {
      t.pro_guarantees.length = 0;
      ended(t);
    });
    await loadProGuarantee(ME, now);
    expect(writes()).toEqual([]);
  });
});

describe("a refused claim", () => {
  const withReport = (reportId: string) =>
    open("nothing", 0, (t) => {
      const start = t.pro_guarantees[0] as { id: string };
      Object.assign(t, {
        pro_guarantee_claims: [
          {
            id: "c1",
            guarantee_id: start.id,
            student_clerk_id: ME,
            status: "refused",
            reason: "The name does not match.",
            final_report_id: "r-first",
            final_score: 1200,
            submitted_at: now.toISOString(),
            created_at: now.toISOString(),
          },
        ],
        score_reports: [
          {
            id: reportId,
            student_clerk_id: ME,
            kind: "after",
            created_at: now.toISOString(),
            read_total: 1200,
            read_test_date: now.toISOString().slice(0, 10),
            corrected_at: null,
            review_verdict: null,
          },
        ],
      });
    });

  it("is answered for its own report, and does not stand in the way of a better one (G75)", async () => {
    withReport("r-first");
    const first = await loadProGuarantee(ME, now);
    expect(first).toMatchObject({ finalWhy: "answered" });
    expect(first.standing.claim).toMatchObject({ status: "refused" });
    withReport("r-second");
    const second = await loadProGuarantee(ME, now);
    expect(second.finalReport?.id).toBe("r-second");
    expect(second.finalWhy).not.toBe("answered");
  });
});
