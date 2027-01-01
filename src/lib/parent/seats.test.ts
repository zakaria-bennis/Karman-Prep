import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => {
    throw new Error("tests pass a fake client");
  },
}));

import { MARCH_PROGRAM, NEXT_PROGRAMS } from "@/lib/marketing/offer";
import type { UntypedAdmin } from "@/lib/school/db";
import { fakeDb, type Tables } from "./fake-db.testkit";
import { parentSeats } from "./seats";

const now = new Date("2026-12-01T12:00:00.000Z");
const dad = { clerkId: "c-dad", userId: "dad" };
const mom = { clerkId: "c-mom", userId: "mom" };
let tables: Tables;
let db: UntypedAdmin;

const seat = (over: Record<string, unknown> = {}) => ({
  id: "seat-1",
  status: "paid",
  paid_at: "2026-11-30T10:00:00.000Z",
  student_first_name: "Maya",
  claim_token: "claim-1",
  clerk_user_id: null,
  stripe_customer_id: "cus_1",
  details: { buyer: "c-dad" },
  parent_clerk_ids: ["c-dad", "c-mom"],
  ...over,
});

beforeEach(() => {
  tables = {
    users: [{ id: "kid", clerk_id: "c-kid", role: "student" }],
    seat_reservations: [seat()],
    parent_invites: [],
  };
  db = fakeDb(tables, () => now).db;
});

describe("what a parent on a paid seat sees before the student connects them (review S7)", () => {
  it("no account yet: the student's link to send, and billing only for the parent who paid", async () => {
    expect(await parentSeats(dad, [], db, now)).toEqual([
      {
        studentFirstName: "Maya",
        claimPath: "/reserve/claim?r=claim-1",
        asked: false,
        billingId: "seat-1",
        toCome: null,
        classWords: expect.any(String),
        deposit: false,
      },
    ]);
    expect((await parentSeats(mom, [], db, now))[0].billingId).toBeNull();
  });

  it("the student has an account and was asked: waiting, with no link and nothing of the student", async () => {
    tables.seat_reservations = [seat({ clerk_user_id: "c-kid" })];
    tables.parent_invites = [
      {
        student_user_id: "kid",
        claimed_by_user_id: "dad",
        expires_at: "2026-12-14T00:00:00.000Z",
      },
    ];
    const [mine] = await parentSeats(dad, [], db, now);
    expect(mine).toEqual({
      studentFirstName: "Maya",
      claimPath: null,
      asked: true,
      billingId: "seat-1",
      toCome: null,
      classWords: expect.any(String),
      deposit: false,
    });
    // the other parent was not asked for, so is not shown as waiting
    expect((await parentSeats(mom, [], db, now))[0].asked).toBe(false);
  });

  it("after a no, or once the request ran out: not waiting, and the payer keeps billing", async () => {
    tables.seat_reservations = [seat({ clerk_user_id: "c-kid" })];
    tables.parent_invites = [
      {
        student_user_id: "kid",
        claimed_by_user_id: "dad",
        declined_at: "2026-12-01T09:00:00.000Z",
        expires_at: "2026-12-14T00:00:00.000Z",
      },
    ];
    expect(await parentSeats(dad, [], db, now)).toEqual([
      {
        studentFirstName: "Maya",
        claimPath: null,
        asked: false,
        billingId: "seat-1",
        toCome: null,
        classWords: expect.any(String),
        deposit: false,
      },
    ]);
    tables.parent_invites = [
      { student_user_id: "kid", claimed_by_user_id: "dad", expires_at: "2026-11-30T00:00:00.000Z" },
    ];
    expect((await parentSeats(dad, [], db, now))[0].asked).toBe(false);
  });

  it("leaves out a seat whose student is connected, an unpaid seat and another family's seat", async () => {
    tables.seat_reservations = [
      seat({ clerk_user_id: "c-kid" }),
      seat({ id: "seat-2", status: "started" }),
      seat({ id: "seat-3", parent_clerk_ids: ["c-else"], details: { buyer: "c-else" } }),
    ];
    expect(await parentSeats(dad, ["c-kid"], db, now)).toEqual([]);
  });
});

it("after a deposit: the payments still to come, to the payer only, and none once they are over", async () => {
  tables.seat_reservations = [
    seat({ payment_option: "installments", program_id: NEXT_PROGRAMS[0].id }),
  ];
  const at = async (who: typeof dad, when = now) =>
    (await parentSeats(who, [], db, when))[0].toCome;
  const { count, amount } = MARCH_PROGRAM.installments;
  expect(await at(dad)).toContain(`${count} payments of $${amount} to come, on `);
  expect(await at(mom)).toBeNull();
  expect(await at(dad, new Date("2028-01-01T00:00:00Z"))).toBeNull();
});
