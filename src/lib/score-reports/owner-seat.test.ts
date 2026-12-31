// The seat link after the SAT (review of PR 544, 2026-12-09): a family holding /reserve/welcome?r= may
// send or correct the report after the test, but once the seat's program SAT day is over (noon UTC the
// day after, as access) the starting report is closed to the link too (afterOnly). Once a student's account holds the
// seat, the report after the test is that student's alone to send, signed in (beforeOnly).
import { describe, expect, it, vi } from "vitest";
import { MARCH_PROGRAM } from "@/lib/marketing/offer";

const SEAT = "00000000-0000-4000-8000-00000000005e";
const m = vi.hoisted(() => ({
  programId: "" as string | null,
  me: null as string | null,
  student: null as string | null,
  user: { data: { email: "kid@example.com" }, error: null } as Record<string, unknown>,
}));

vi.mock("server-only", () => ({}));
vi.mock("./check", () => ({ readReport: vi.fn(), SCORE_REPORT_MODEL: "none" }));
vi.mock("@/lib/scholarship/pdf-read", () => ({ readPdfFacts: vi.fn() }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: m.me }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({ resolveEffectiveClerkId: vi.fn() }));
vi.mock("@/lib/plans", () => ({ getPlan: vi.fn(), getClaimPlan: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => m.user }) }) }),
  }),
}));
vi.mock("@/lib/reserve/service", () => ({
  findReservation: async () => ({
    id: SEAT,
    status: "paid",
    clerk_user_id: m.student,
    student_first_name: "Invented",
    start_score: null,
    program_id: m.programId,
  }),
}));

import { ownerFor } from "./store";

const SAT = MARCH_PROGRAM.satDate;
const nextDay = new Date(Date.parse(`${SAT}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

const afterOnlyAt = async (iso: string) => {
  const who = await ownerFor(SEAT, new Date(iso));
  if (!who.ok) throw new Error("the seat should be found");
  return who.owner.afterOnly === true;
};

describe("ownerFor with a seat link", () => {
  it("takes either report until noon UTC the day after the program's SAT", async () => {
    m.programId = MARCH_PROGRAM.id;
    expect(await afterOnlyAt(`${SAT}T23:00:00Z`)).toBe(false);
    expect(await afterOnlyAt(`${nextDay}T11:59:00Z`)).toBe(false);
  });

  it("takes only the report after the test from then on", async () => {
    m.programId = MARCH_PROGRAM.id;
    expect(await afterOnlyAt(`${nextDay}T12:00:00Z`)).toBe(true);
    expect(await afterOnlyAt(`${nextDay.slice(0, 4)}-12-31T12:00:00Z`)).toBe(true);
  });

  it("a seat whose program is not settled stays as before", async () => {
    m.programId = "undecided";
    expect(await afterOnlyAt(`${nextDay}T12:00:00Z`)).toBe(false);
  });

  it("is in the student's name for the student, and the seat's alone for anyone else", async () => {
    const at = new Date(`${SAT}T00:00:00Z`);
    for (const [me, student, named] of [
      [null, null, null],
      [null, "user_kid", null],
      ["user_other", "user_kid", null],
      ["user_kid", "user_kid", "user_kid"],
    ]) {
      Object.assign(m, { me, student });
      expect(await ownerFor(SEAT, at)).toMatchObject({
        ok: true,
        owner: { studentClerkId: named, reservationId: SEAT, seatIds: [SEAT] },
      });
      const who = await ownerFor(SEAT, at);
      expect(who.ok && !!who.owner.beforeOnly).toBe(!!student && !named);
    }
  });

  it("opens nothing once the student was deleted, or while that cannot be told", async () => {
    Object.assign(m, { me: null, student: "user_kid" });
    const at = new Date(`${SAT}T00:00:00Z`);
    for (const user of [
      { data: { email: "deleted-1@deleted.invalid" }, error: null },
      { data: null, error: { message: "down" } },
    ]) {
      m.user = user;
      expect(await ownerFor(SEAT, at)).toEqual({ ok: false, error: "seat" });
    }
  });
});
