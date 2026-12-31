// When a school's time is over, and when a new seat's plan ends.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { UntypedAdmin } from "./db";

vi.mock("server-only", () => ({}));
vi.mock("./db", () => ({ untypedAdmin: () => ({}) }));

const { grantSchoolPractice, schoolTime } = await import("./plan-bridge");

type Failed = { code?: string; message: string } | null;
let school: { free_until: string; billing_status: string };
let latest: string | null;
let failed: { schools: Failed; plan_grants: Failed };
const saved = vi.fn();

const db = {
  from: (table: "schools" | "plan_grants") => {
    const q: Record<string, unknown> = {};
    for (const step of ["select", "eq", "is", "not", "order"]) q[step] = () => q;
    q.single = async () => ({ data: failed.schools ? null : school, error: failed.schools });
    q.limit = async () => ({
      data: latest && !failed[table] ? [{ expires_at: latest }] : [],
      error: failed[table],
    });
    q.upsert = async (row: unknown) => (saved(row), { error: null });
    return q;
  },
} as unknown as UntypedAdmin;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-01-10T00:00:00Z") });
  school = { free_until: "2027-06-30", billing_status: "free_year" };
  latest = null;
  failed = { schools: null, plan_grants: null };
  saved.mockClear();
});
afterEach(() => vi.useRealTimers());

describe("a school's time", () => {
  it("runs through the whole last day of the free year, everywhere", async () => {
    expect(await schoolTime("s1", db)).toEqual({ endsAt: "2027-07-01T12:00:00.000Z", over: false });
    vi.setSystemTime(new Date("2027-07-01T11:59:00Z"));
    expect((await schoolTime("s1", db)).over).toBe(false);
    vi.setSystemTime(new Date("2027-07-01T12:00:00Z"));
    expect((await schoolTime("s1", db)).over).toBe(true);
  });

  it("goes on to the end of the time paid for", async () => {
    school = { free_until: "2026-06-30", billing_status: "canceled" };
    latest = "2027-02-01T00:00:00Z";
    expect(await schoolTime("s1", db)).toEqual({ endsAt: latest, over: false });
    vi.setSystemTime(new Date("2027-02-02T00:00:00Z"));
    expect((await schoolTime("s1", db)).over).toBe(true);
  });

  it.each(["renewal_set", "active", "past_due"])("is not over while it renews: %s", async (s) => {
    school = { free_until: "2026-06-30", billing_status: s };
    expect((await schoolTime("s1", db)).over).toBe(false);
  });

  it("throws when it could not be read, and saves no plan without an end", async () => {
    const plan = { studentClerkId: "clerk_u1", schoolId: "s1" };
    failed.schools = { message: "fetch failed" };
    await expect(grantSchoolPractice(plan, db)).rejects.toMatchObject({ message: "fetch failed" });
    failed = { schools: null, plan_grants: { message: "fetch failed" } };
    await expect(schoolTime("s1", db)).rejects.toMatchObject({ message: "fetch failed" });
    expect(saved).not.toHaveBeenCalled();
  });

  it("gives a new seat's plan the school's end", async () => {
    await grantSchoolPractice({ studentClerkId: "clerk_u1", schoolId: "s1" }, db);
    expect(saved).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: "clerk_u1", expires_at: "2027-07-01T12:00:00.000Z" })
    );
  });
});
