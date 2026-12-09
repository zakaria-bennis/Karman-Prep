import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { GUARANTEE } from "@/lib/marketing/offer";
import { memorySupabase } from "@/test/memory-supabase";
import { PLACEMENT_FORM } from "@/lib/exams/placement";
import { loadOfficialStarts, reportWaiting, type ReportFact } from "./official-start";

/** Reading the saved start (guarantee_starts); the saving itself is proved on Postgres in
 *  guarantee-starts.pg.test.ts. Invented people and ids. */
const report = (over: Partial<ReportFact> = {}): ReportFact => ({
  kind: "before",
  read_total: 1180,
  read_test_date: "2026-10-04",
  created_at: "2026-11-05T16:00:00Z",
  review_verdict: null,
  ...over,
});

describe("reportWaiting", () => {
  it("waits with no numbers read, or no test date", () => {
    expect(reportWaiting(report({ read_total: null }))).toBe(true);
    expect(reportWaiting(report({ read_test_date: null }))).toBe(true);
  });

  it("does not wait when it would have started the guarantee itself", () => {
    expect(reportWaiting(report())).toBe(false);
  });

  it("waits for an SAT older than the written months, not for one just inside", () => {
    const sent = "2026-11-05";
    const [y, m, d] = sent.split("-").map(Number);
    const inside = new Date(Date.UTC(y!, m! - 1 - GUARANTEE.baselineMonths, d!));
    const outside = new Date(inside);
    outside.setUTCDate(outside.getUTCDate() - 1);
    const day = (x: Date) => x.toISOString().slice(0, 10);
    expect(reportWaiting(report({ read_test_date: day(inside) }))).toBe(false);
    expect(reportWaiting(report({ read_test_date: day(outside) }))).toBe(true);
  });

  it("counts the months back as Postgres does, from the last day of a longer month", () => {
    // Aug 31 less six months is Feb 28 (2026 is not a leap year)
    const late = report({ created_at: "2026-08-31T16:00:00Z" });
    expect(reportWaiting({ ...late, read_test_date: "2026-02-28" })).toBe(
      GUARANTEE.baselineMonths === 6
        ? false
        : reportWaiting({ ...late, read_test_date: "2026-02-28" })
    );
    if (GUARANTEE.baselineMonths === 6)
      expect(reportWaiting({ ...late, read_test_date: "2026-02-27" })).toBe(true);
  });

  it("waits for an SAT dated after the Central day the report was sent", () => {
    // 03:00 UTC on Nov 1 is still Oct 31 in Chicago
    const evening = report({ created_at: "2026-11-01T03:00:00Z" });
    expect(reportWaiting({ ...evening, read_test_date: "2026-10-31" })).toBe(false);
    expect(reportWaiting({ ...evening, read_test_date: "2026-11-01" })).toBe(true);
  });

  it("never waits on a fake or an after report", () => {
    expect(reportWaiting(report({ read_total: null, review_verdict: "fake" }))).toBe(false);
    expect(reportWaiting(report({ read_total: null, kind: "after" }))).toBe(false);
  });
});

describe("loadOfficialStarts", () => {
  const saved = (over: Record<string, unknown>) => ({
    id: "00000000-0000-4000-8000-0000000000e1",
    student_clerk_id: null,
    reservation_id: null,
    score: 1100,
    source: "placement",
    set_at: "2026-11-01T15:00:00Z",
    voided_at: null,
    ...over,
  });

  it("reads each student's live start by account or any linked seat; a voided one is in review", async () => {
    const db = memorySupabase({
      seat_reservations: [
        { id: "seat_invented_b", clerk_user_id: "user_invented_b", status: "paid" },
        { id: "seat_invented_c", clerk_user_id: "user_invented_c", status: "pending" },
      ],
      guarantee_starts: [
        saved({ student_clerk_id: "user_invented_a" }),
        saved({ id: "e2", reservation_id: "seat_invented_b", score: 1240, source: "report" }),
        saved({ id: "e3", reservation_id: "seat_invented_c", score: 1300 }),
        saved({ id: "e4", student_clerk_id: "user_invented_e", voided_at: "2026-11-09T00:00:00Z" }),
      ],
      score_reports: [
        {
          ...report({ read_total: null }),
          student_clerk_id: "user_invented_d",
          reservation_id: null,
        },
      ],
    }).client;
    const starts = await loadOfficialStarts(db as never, [
      "user_invented_a",
      "user_invented_b",
      "user_invented_c",
      "user_invented_d",
      "user_invented_e",
    ]);
    expect(starts.get("user_invented_a")?.start).toMatchObject({
      score: 1100,
      source: "placement",
    });
    expect(starts.get("user_invented_b")?.start).toMatchObject({ score: 1240, source: "report" });
    // a seat counts once linked, whatever its paid status (one start per student, always)
    expect(starts.get("user_invented_c")?.start).toMatchObject({ score: 1300 });
    expect(starts.get("user_invented_d")).toEqual({
      start: null,
      inReview: true,
      voided: false,
      reviewWhy: "report",
      unknown: false,
    });
    // after a void with nothing in its place: in review until an admin sets one
    expect(starts.get("user_invented_e")).toEqual({
      start: null,
      inReview: true,
      voided: true,
      reviewWhy: "voided",
      unknown: false,
    });
  });

  it("says why a start is in review: a sent report first, then a finished exam, then a void", async () => {
    const db = memorySupabase({
      seat_reservations: [],
      guarantee_starts: [
        saved({ id: "v1", student_clerk_id: "user_invented_p", voided_at: "2026-11-09T00:00:00Z" }),
        saved({ id: "v2", student_clerk_id: "user_invented_q", voided_at: "2026-11-09T00:00:00Z" }),
        saved({ id: "v3", student_clerk_id: "user_invented_v", voided_at: "2026-11-09T00:00:00Z" }),
      ],
      score_reports: [
        {
          ...report({ read_total: null }),
          student_clerk_id: "user_invented_q",
          reservation_id: null,
        },
      ],
      exam_sittings: [
        {
          student_id: "user_invented_x",
          form: PLACEMENT_FORM,
          completed_at: "2026-11-02T00:00:00Z",
        },
        {
          student_id: "user_invented_p",
          form: PLACEMENT_FORM,
          completed_at: "2026-11-10T00:00:00Z",
        },
        { student_id: "user_invented_o", form: PLACEMENT_FORM, completed_at: null },
      ],
    }).client;
    const starts = await loadOfficialStarts(db as never, [
      "user_invented_x",
      "user_invented_p",
      "user_invented_q",
      "user_invented_v",
      "user_invented_o",
    ]);
    const why = (id: string) => starts.get(id)?.reviewWhy;
    // the exam finished, no start saved yet: the family sent no report
    expect(why("user_invented_x")).toBe("placement");
    // voided, then the exam finished again: still the exam
    expect(why("user_invented_p")).toBe("placement");
    // a report the family sent wins over a void
    expect(why("user_invented_q")).toBe("report");
    // a void with nothing in its place
    expect(why("user_invented_v")).toBe("voided");
    expect(starts.get("user_invented_v")?.inReview).toBe(true);
    // an exam not finished is no start and nothing in review
    expect(starts.get("user_invented_o")).toMatchObject({ inReview: false, reviewWhy: null });
  });

  it("is unknown, never none, when a read fails", async () => {
    // no guarantee_starts table: the memory database answers that read with an error
    const db = memorySupabase({ seat_reservations: [] }).client;
    const fail = {
      from: (t: string) =>
        t === "guarantee_starts"
          ? {
              select: () => ({ or: async () => ({ data: null, error: { message: "down" } }) }),
            }
          : db.from(t),
    };
    const starts = await loadOfficialStarts(fail as never, ["user_invented_a"]);
    expect(starts.get("user_invented_a")).toEqual({
      start: null,
      inReview: false,
      voided: false,
      reviewWhy: null,
      unknown: true,
    });
  });

  it("is unknown, never in review or none, when the placement exam read fails", async () => {
    const db = memorySupabase({
      seat_reservations: [],
      guarantee_starts: [],
      score_reports: [],
    }).client;
    const down = { data: null, error: { message: "down" } };
    const chain: Record<string, unknown> = {};
    for (const m of ["select", "eq", "not"]) chain[m] = () => chain;
    chain.in = async () => down;
    const fail = { from: (t: string) => (t === "exam_sittings" ? chain : db.from(t)) };
    const starts = await loadOfficialStarts(fail as never, ["user_invented_a"]);
    expect(starts.get("user_invented_a")).toEqual({
      start: null,
      inReview: false,
      voided: false,
      reviewWhy: null,
      unknown: true,
    });
  });
});
