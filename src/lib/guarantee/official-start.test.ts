import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { memorySupabase } from "@/test/memory-supabase";
import { loadOfficialStarts, pickOfficialStart, type ReportFact } from "./official-start";

/** The guarantee's one starting score. Invented people and ids. */
const report = (over: Partial<ReportFact> = {}): ReportFact => ({
  kind: "before",
  created_at: "2026-11-05T10:00:00Z",
  read_total: 1180,
  student_total: null,
  corrected_at: null,
  verdict: "looks-real",
  review_verdict: null,
  reviewed_at: null,
  ...over,
});
const placement = (completed_at: string | null, total = 1120) => ({
  completed_at,
  result: { total },
});

describe("pickOfficialStart", () => {
  it("has no start from nothing", () => {
    expect(pickOfficialStart([], [])).toEqual({ start: null, inReview: false });
  });

  it("takes a finished placement exam, from when it was finished", () => {
    expect(pickOfficialStart([placement("2026-11-01T15:00:00Z")], [])).toEqual({
      start: { score: 1120, source: "placement", at: "2026-11-01T15:00:00Z" },
      inReview: false,
    });
  });

  it("does not take a placement exam still open", () => {
    expect(pickOfficialStart([placement(null)], []).start).toBeNull();
  });

  it("takes a report whose check found nothing, from when it was sent", () => {
    expect(pickOfficialStart([], [report()]).start).toEqual({
      score: 1180,
      source: "report",
      at: "2026-11-05T10:00:00Z",
    });
  });

  it("takes a report while our check of it is still running (founder, 2026-12-08: right away)", () => {
    for (const verdict of ["needs-look", null])
      expect(pickOfficialStart([], [report({ verdict })]).start).toEqual({
        score: 1180,
        source: "report",
        at: "2026-11-05T10:00:00Z",
      });
  });

  it("keeps the moment it was sent when an admin clears it later", () => {
    const cleared = report({
      verdict: "needs-look",
      review_verdict: "real",
      reviewed_at: "2026-11-09T09:00:00Z",
    });
    expect(pickOfficialStart([], [cleared]).start?.at).toBe("2026-11-05T10:00:00Z");
  });

  it("holds a report with no numbers read yet as in review: not a start, and not missing", () => {
    expect(pickOfficialStart([], [report({ verdict: null, read_total: null })])).toEqual({
      start: null,
      inReview: true,
    });
  });

  it("never takes a report ruled fake, even one whose check found nothing", () => {
    expect(
      pickOfficialStart(
        [],
        [report({ review_verdict: "fake", reviewed_at: "2026-11-09T09:00:00Z" })]
      )
    ).toEqual({ start: null, inReview: false });
  });

  it("reads the student's own corrected numbers", () => {
    const own = report({
      verdict: "needs-look",
      corrected_at: "2026-11-05T10:05:00Z",
      student_total: 1210,
      review_verdict: "real",
      reviewed_at: "2026-11-06T09:00:00Z",
    });
    expect(pickOfficialStart([], [own]).start?.score).toBe(1210);
  });

  it("never takes an after report as the start", () => {
    expect(pickOfficialStart([], [report({ kind: "after" })]).start).toBeNull();
  });

  it("keeps the earliest: a report for an older SAT sent after the placement exam does not move the start", () => {
    const state = pickOfficialStart(
      [placement("2026-11-01T15:00:00Z", 1120)],
      [report({ created_at: "2026-11-20T10:00:00Z", read_total: 1250 })]
    );
    expect(state.start).toMatchObject({ score: 1120, source: "placement" });
  });

  it("keeps a report sent before the placement exam", () => {
    const state = pickOfficialStart(
      [placement("2026-11-10T15:00:00Z", 1120)],
      [report({ created_at: "2026-11-02T10:00:00Z" })]
    );
    expect(state.start).toMatchObject({ score: 1180, source: "report" });
  });

  it("is not in review once a start is in", () => {
    const state = pickOfficialStart(
      [placement("2026-11-01T15:00:00Z")],
      [report({ read_total: null, verdict: null, created_at: "2026-11-20T10:00:00Z" })]
    );
    expect(state).toMatchObject({ start: { source: "placement" }, inReview: false });
  });
});

describe("loadOfficialStarts", () => {
  it("reads each student's own sittings and reports, from their account and their paid seats", async () => {
    const db = memorySupabase({
      exam_sittings: [
        {
          student_id: "user_invented_a",
          form: 99,
          completed_at: "2026-11-01T15:00:00Z",
          result: { total: 1100 },
        },
        {
          student_id: "user_invented_a",
          form: 3,
          completed_at: "2026-11-03T15:00:00Z",
          result: { total: 1300 },
        },
      ],
      seat_reservations: [
        { id: "seat_invented_b", clerk_user_id: "user_invented_b", status: "paid" },
        { id: "seat_invented_c", clerk_user_id: "user_invented_c", status: "pending" },
      ],
      score_reports: [
        {
          ...report({ read_total: 1240 }),
          student_clerk_id: null,
          reservation_id: "seat_invented_b",
        },
        { ...report(), student_clerk_id: null, reservation_id: "seat_invented_c" },
        {
          ...report({ verdict: null, read_total: null }),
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
    ]);
    // a practice exam (form 3) is never the start
    expect(starts.get("user_invented_a")?.start).toMatchObject({
      score: 1100,
      source: "placement",
    });
    expect(starts.get("user_invented_b")?.start).toMatchObject({ score: 1240, source: "report" });
    // a seat that was never paid carries nothing
    expect(starts.get("user_invented_c")).toEqual({ start: null, inReview: false });
    expect(starts.get("user_invented_d")).toEqual({ start: null, inReview: true });
  });
});
