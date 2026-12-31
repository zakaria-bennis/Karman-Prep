// Correcting a report in the claim window (review of PR 544, 2026-12-09): once the plan has ended and
// only the claim window lets the student in (afterOnly), the starting report, the guarantee's baseline,
// cannot be changed; the report after the test still can. On a live plan both can, as before.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Owner } from "./store";

const ID_BEFORE = "00000000-0000-4000-8000-0000000000b1";
const ID_AFTER = "00000000-0000-4000-8000-0000000000a1";
const m = vi.hoisted(() => ({
  updates: [] as { id: unknown; values: unknown }[],
  reviewed: null as string | null,
  /** A person checks the report between the student's page and their save. */
  reviewedMeanwhile: false,
}));

vi.mock("server-only", () => ({}));
vi.mock("./check", () => ({ readReport: vi.fn(), SCORE_REPORT_MODEL: "none" }));
vi.mock("@/lib/scholarship/pdf-read", () => ({ readPdfFacts: vi.fn() }));
vi.mock("@/lib/reserve/service", () => ({ findReservation: vi.fn() }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: null }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({ resolveEffectiveClerkId: vi.fn() }));
vi.mock("@/lib/plans", () => ({ getPlan: vi.fn(), getClaimPlan: vi.fn() }));

const row = (id: string, kind: "before" | "after") => ({
  id,
  kind,
  created_at: "2027-01-10T00:00:00Z",
  read_total: 1200,
  read_reading_writing: 600,
  read_math: 600,
  read_test_date: "2026-08-23",
  student_total: null,
  student_reading_writing: null,
  student_math: null,
  student_test_date: null,
  corrected_at: null,
  review_verdict: m.reviewed,
});

vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      let values: unknown = null;
      let id: unknown = null;
      const q: Record<string, unknown> = {};
      for (const k of ["select", "or", "order"]) q[k] = () => q;
      q.update = (v: unknown) => ((values = v), q);
      q.eq = (_col: string, v: unknown) => ((id = v), q);
      // the student's reports
      q.limit = async () => ({
        data: [row(ID_BEFORE, "before"), row(ID_AFTER, "after")],
        error: null,
      });
      q.is = () => q;
      q.maybeSingle = async () => {
        if (m.reviewedMeanwhile) return { data: null, error: null };
        m.updates.push({ id, values });
        return {
          data: {
            ...row(String(id), id === ID_BEFORE ? "before" : "after"),
            corrected_at: "now",
          },
          error: null,
        };
      };
      q.single = async () => {
        return { data: { ...row(String(id), "after"), flags: [] }, error: null };
      };
      return q;
    },
  }),
}));

import { correctReport } from "./store";

const owner = (afterOnly: boolean): Owner => ({
  studentClerkId: "kid_invented",
  reservationId: null,
  seatIds: [],
  firstName: "Invented",
  lastName: null,
  declaredTotal: null,
  uploadedBy: "kid_invented",
  ...(afterOnly ? { afterOnly: true } : {}),
});
const lower = (id: string) => ({
  id,
  total: 1000,
  readingWriting: 500,
  math: 500,
  testDate: "2026-08-23",
});

beforeEach(() => {
  m.updates = [];
  m.reviewed = null;
  m.reviewedMeanwhile = false;
});

describe("correcting a report in the claim window", () => {
  it("refuses the starting report and writes nothing", async () => {
    expect(await correctReport(owner(true), lower(ID_BEFORE))).toEqual({
      ok: false,
      refused: true,
    });
    expect(m.updates).toEqual([]);
  });

  it("still corrects the report after the test", async () => {
    const saved = await correctReport(owner(true), lower(ID_AFTER));
    expect(saved.ok).toBe(true);
    expect(m.updates.map((u) => u.id)).toEqual([ID_AFTER]);
  });

  it("on a live plan the starting report is correctable, as before", async () => {
    const saved = await correctReport(owner(false), lower(ID_BEFORE));
    expect(saved.ok).toBe(true);
    expect(m.updates.map((u) => u.id)).toEqual([ID_BEFORE]);
  });
});

it("by a seat's link, once an account holds the seat, only the starting report is corrected", async () => {
  const link = { ...owner(false), studentClerkId: null, seatIds: ["s1"], beforeOnly: true };
  expect(await correctReport(link, lower(ID_AFTER))).toEqual({ ok: false, student: true });
  expect(m.updates).toEqual([]);
  expect((await correctReport(link, lower(ID_BEFORE))).ok).toBe(true);
});

describe("correcting a report a person has checked", () => {
  it.each(["real", "fake"])("changes nothing once it is judged %s", async (verdict) => {
    m.reviewed = verdict;
    expect(await correctReport(owner(false), lower(ID_AFTER))).toEqual({ ok: false, locked: true });
    expect(m.updates).toEqual([]);
  });

  it("keeps the check when it lands while the student is typing", async () => {
    m.reviewedMeanwhile = true;
    expect(await correctReport(owner(false), lower(ID_AFTER))).toEqual({ ok: false, locked: true });
  });
});
