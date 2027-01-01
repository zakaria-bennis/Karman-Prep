// Who waits for a yes to a later SAT date, and the yes. Invented rows only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import { moveRuleLine, proUntilLine, proUntilNote } from "@/lib/plans/keep-pro-words";

const m = vi.hoisted(() => ({
  db: null as unknown as { client: unknown },
  end: vi.fn(async (_id: string) => [] as string[]),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.db.client }));
vi.mock("@/lib/checkout/package-rules", () => ({ endKeptPlans: m.end }));

import { supabasePlanDataSource } from "@/lib/plans/supabase-source";
import { dateAskOf, dateAsks, keepProOpen, dateAskWithHours, ownMoveLeft } from "./keep-pro-open";

const NOW = "2027-02-01T18:00:00Z";
const [MAR, MAY, JUN] = ["2027-03-06", "2027-05-01", "2027-06-05"];
type Rows = Record<string, Record<string, unknown>[]>;
let rows: Rows;
const grant = (who: string, plan = "private-10", over = {}) => ({
  id: `g-${who}-${plan}`,
  user_id: who,
  plan_id: plan,
  source: "purchase",
  source_ref: null,
  starts_at: "2026-12-01T00:00:00Z",
  created_at: "2026-12-01T00:00:00Z",
  expires_at: null,
  revoked_at: null,
  granted_by: null,
  sponsor_user_id: null,
  ...over,
});
let id = 0;
const move = (who: string, from: string, to: string | null, at: string) => ({
  id: ++id,
  student_id: who,
  from_date: from,
  to_date: to,
  agreed_by: null,
  saved_at: at,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(NOW) });
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.end.mockClear();
  const kid = (who: string, date: string) => ({
    id: `u-${who}`,
    clerk_id: who,
    first_name: who,
    last_name: null,
    email: `${who}@example.com`,
    role: "student",
    sat_test_date: date,
  });
  rows = {
    users: [kid("ava", JUN), kid("ben", MAY), kid("cal", JUN)],
    plan_grants: [grant("ava"), grant("ben"), grant("cal", "private-10", { revoked_at: NOW })],
    sat_date_moves: [
      move("ava", MAR, MAY, "2026-12-20T00:00:00Z"),
      move("ava", MAY, JUN, "2027-01-20T00:00:00Z"),
      move("ben", MAR, MAY, "2027-01-20T00:00:00Z"),
      move("cal", MAR, MAY, "2026-12-20T00:00:00Z"),
      move("cal", MAY, JUN, "2027-01-20T00:00:00Z"),
    ],
    subscriptions: [],
    cohort_members: [],
    seat_reservations: [],
  };
  m.db = memorySupabase(rows);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the SAT dates waiting for a yes", () => {
  it("lists the student past their one move, not one still on it or without a package", async () => {
    expect(await dateAsks()).toEqual([
      {
        userId: "u-ava",
        clerkId: "ava",
        name: "ava",
        date: JUN,
        until: MAY,
        over: false,
        tutor: true,
        hours: true,
        at: "2027-01-20T00:00:00Z",
      },
    ]);
    expect(await dateAsks(["ben"])).toEqual([]);
    expect(await dateAsks([])).toEqual([]);
  });

  it("is quiet when a class of their own keeps Pro open", async () => {
    rows.plan_grants.push(grant("ava", "cohort", { source_ref: "cs_1" }));
    const source = supabasePlanDataSource();
    const placed = (sat: string) =>
      dateAskOf("ava", new Date(), {
        ...source,
        cohortSats: async () => ({ classDays: [sat], seatDays: {} }),
      });
    expect(await placed(JUN)).toBeNull();
  });

  it("one yes keeps Pro open until that date, and asks nobody again", async () => {
    const yes = { clerkId: "ava", date: JUN, by: "u-tutor" };
    expect(await keepProOpen(yes)).toEqual({ ok: true });
    expect(rows.sat_date_moves.at(-1)).toMatchObject({
      student_id: "ava",
      from_date: JUN,
      to_date: JUN,
      agreed_by: "u-tutor",
    });
    expect(m.end).toHaveBeenCalledWith("ava");
    expect(await dateAsks()).toEqual([]);
    const kept = rows.sat_date_moves.length;
    expect(await keepProOpen(yes)).toEqual({ ok: true });
    expect(rows.sat_date_moves).toHaveLength(kept);
  });

  it("a yes to a date the student has since changed is refused", async () => {
    const r = await keepProOpen({ clerkId: "ava", date: "2027-08-28", by: "u-tutor" });
    expect(r.ok).toBe(false);
    expect(rows.sat_date_moves).toHaveLength(5);
  });

  it("the student's own line knows about their hours", async () => {
    expect(await dateAskWithHours("ava")).toMatchObject({ until: MAY, hours: expect.any(Boolean) });
    expect(await dateAskWithHours("ben")).toBeNull();
  });
});

describe("the one move a Private student makes alone", () => {
  it("is theirs until they make it, and is said only with a package and a date", async () => {
    // ben moved once; ava twice; cal's package was taken back
    expect(await ownMoveLeft("ben")).toMatchObject({ left: false });
    expect(await ownMoveLeft("ava")).toMatchObject({ left: false });
    expect(await ownMoveLeft("cal")).toBeNull();
    rows.sat_date_moves = [];
    expect(await ownMoveLeft("ben")).toEqual({ left: true, day: MAY });
    // the date taken off: the move is still counted from it, and theirs
    rows.sat_date_moves = [move("ben", MAY, null, "2027-01-20T00:00:00Z")];
    rows.users[1].sat_test_date = null;
    expect(await ownMoveLeft("ben")).toEqual({ left: true, day: MAY });
    // never a date at all
    rows.sat_date_moves = [];
    expect(await ownMoveLeft("ben")).toBeNull();
  });
  it("is told in plain words", () => {
    expect(moveRuleLine(true)).toContain("once");
    expect(moveRuleLine(false)).toContain("your tutor or Karman support has to agree");
  });
});

describe("the words", () => {
  const base = { until: MAY, over: false, hours: false, tutor: true };
  it("say how long Pro stays open and who can keep it going", () => {
    expect(proUntilLine(base)).toBe(
      "Your new date is saved. Pro stays open until May 1. Your tutor or Karman support can keep it going."
    );
    expect(proUntilLine({ ...base, tutor: false, over: true })).toBe(
      "Your new date is saved. Pro was open until May 1. Karman support can open it again."
    );
    expect(proUntilLine({ ...base, hours: true })).toBe(
      "Your new date is saved. Pro stays open until May 1, and for as long as you have hours booked or left to book. Your tutor or Karman support can keep it going after that."
    );
    expect(proUntilLine({ ...base, hours: true, over: true })).toBe(
      "Your new date is saved. Pro stays open for as long as you have hours booked or left to book. Your tutor or Karman support can keep it going after that."
    );
  });
  it("tell the tutor and the admin the same, hours left included", () => {
    expect(proUntilNote(base)).toBe("Pro stays open until May 1");
    expect(proUntilNote({ ...base, over: true })).toBe("Pro was open until May 1");
    expect(proUntilNote({ ...base, hours: true })).toBe(
      "Pro stays open until May 1, and while they have hours booked or left"
    );
    expect(proUntilNote({ ...base, hours: true, over: true })).toBe(
      "Pro stays open while they have hours booked or left"
    );
  });
});
