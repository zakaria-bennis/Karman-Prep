// The nightly job (review, 2026-12-17): nothing at all while the switch is off or outside its
// hours; a few students a run, picked up again by the next run; students with no new answers only
// have their look time moved on. In memory, with invented people only.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { client, DAY, iso, NOW, SOFIA, tables, type Row } from "@/test/integrity-fixture";

const m = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));

import { JOB_CHECKS, runIntegrityJobNow } from "./job";
import { RULE_VERSION } from "./saved";

/** 07:30 UTC, inside the job's hours, the morning after the sample's last set. */
const AT = Date.parse("2026-12-17T07:30:00Z");
const use = (rows: Record<string, Row[]>, failAt = -1) => {
  const c = client(rows, failAt);
  m.client = c.db;
  return c;
};
/** The sample, and `n` more students who each started a set yesterday. */
function busy(n: number) {
  const rows = tables();
  for (let i = 0; i < n; i++) {
    rows.users.push({
      id: `u-s${i}`,
      clerk_id: `synthetic_s${i}`,
      first_name: "Sam",
      last_name: null,
    });
    rows.quiz_runs.push({
      id: `r-s${i}`,
      student_id: `synthetic_s${i}`,
      kind: "practice-set",
      started_at: iso(AT - DAY),
    });
  }
  return rows;
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("the nightly job", () => {
  it("does nothing at all while the switch is off, or outside its hours", async () => {
    const c = use(busy(3));
    expect(await runIntegrityJobNow(AT, false)).toBeNull();
    expect(await runIntegrityJobNow(NOW, true)).toBeNull();
    expect(c.seen).toEqual([]);
  });

  it("checks a few students a run, and the next run carries on", async () => {
    const rows = busy(8);
    use(rows);
    // the sample student and eight more have sets in the last two days
    expect(await runIntegrityJobNow(AT, true)).toEqual({ checked: JOB_CHECKS, unchanged: 0 });
    expect(rows.integrity_results).toHaveLength(JOB_CHECKS);
    expect(await runIntegrityJobNow(AT + 120_000, true)).toEqual({
      checked: 9 - JOB_CHECKS,
      unchanged: 0,
    });
    expect(rows.integrity_results).toHaveLength(9);
    expect(rows.integrity_results.find((r) => r.student_id === SOFIA)).toMatchObject({
      flagged: true,
    });
    // everyone was looked at tonight: the next run has nothing to do
    expect(await runIntegrityJobNow(AT + 240_000, true)).toEqual({ checked: 0, unchanged: 0 });
  });

  it("only moves the look time on for a student with no new answers", async () => {
    const rows = tables();
    const before = {
      student_id: SOFIA,
      flagged: false,
      evidence: [],
      latest_at: null,
      newest_seen: iso(NOW),
      rule_version: RULE_VERSION,
      computed_at: iso(AT - DAY),
      checked_at: iso(AT - DAY),
    };
    rows.integrity_results = [{ ...before }];
    use(rows);
    expect(await runIntegrityJobNow(AT, true)).toEqual({ checked: 0, unchanged: 1 });
    expect(rows.integrity_results[0]).toEqual({ ...before, checked_at: iso(AT) });
  });

  it("checks a flagged result again each night, even with nothing new", async () => {
    const rows = tables();
    rows.quiz_runs = rows.quiz_runs.filter((r) => Date.parse(String(r.started_at)) < AT - 2 * DAY);
    rows.integrity_results = [
      {
        student_id: SOFIA,
        flagged: true,
        evidence: [],
        latest_at: iso(AT - 3 * DAY),
        newest_seen: iso(NOW),
        rule_version: RULE_VERSION,
        computed_at: iso(AT - DAY),
        checked_at: iso(AT - DAY),
      },
    ];
    use(rows);
    expect(await runIntegrityJobNow(AT, true)).toEqual({ checked: 1, unchanged: 0 });
    expect(rows.integrity_results[0].computed_at).toBe(iso(AT));
  });

  it("never throws: a failed read stops the run and the next run tries again", async () => {
    const rows = busy(1);
    use(rows, 0);
    expect(await runIntegrityJobNow(AT, true)).toBeNull();
    expect(rows.integrity_results).toEqual([]);
  });
});
