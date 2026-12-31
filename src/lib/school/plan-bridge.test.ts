// When a school's time is over, and when a new seat's plan ends.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { UntypedAdmin } from "./db";

vi.mock("server-only", () => ({}));
vi.mock("./db", () => ({ untypedAdmin: () => ({}) }));

const { grantSchoolPractice, schoolTime } = await import("./plan-bridge");

type Failed = { code?: string; message: string } | null;
let school: { free_until: string; closed_at: string | null };
let failed: Failed;
const saved = vi.fn();

const db = {
  from: () => {
    const q: Record<string, unknown> = {};
    for (const step of ["select", "eq"]) q[step] = () => q;
    q.single = async () => ({ data: failed ? null : school, error: failed });
    q.upsert = async (row: unknown) => (saved(row), { error: null });
    return q;
  },
} as unknown as UntypedAdmin;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-01-10T00:00:00Z") });
  school = { free_until: "2027-06-30", closed_at: null };
  failed = null;
  saved.mockClear();
});
afterEach(() => vi.useRealTimers());

describe("a school's time", () => {
  it("runs through the school's whole last day, everywhere", async () => {
    expect(await schoolTime("s1", db)).toEqual({ endsAt: "2027-07-01T12:00:00.000Z", over: false });
    vi.setSystemTime(new Date("2027-07-01T11:59:00Z"));
    expect((await schoolTime("s1", db)).over).toBe(false);
    vi.setSystemTime(new Date("2027-07-01T12:00:00Z"));
    expect((await schoolTime("s1", db)).over).toBe(true);
  });

  it("is over at once when the founder closes the school", async () => {
    school.closed_at = "2027-01-09T00:00:00Z";
    expect((await schoolTime("s1", db)).over).toBe(true);
  });

  it("throws when it could not be read, and saves no plan without an end", async () => {
    const plan = { studentClerkId: "clerk_u1", schoolId: "s1" };
    failed = { message: "fetch failed" };
    await expect(grantSchoolPractice(plan, db)).rejects.toMatchObject({ message: "fetch failed" });
    expect(saved).not.toHaveBeenCalled();
  });

  it("gives a new seat's plan the school's end", async () => {
    await grantSchoolPractice({ studentClerkId: "clerk_u1", schoolId: "s1" }, db);
    expect(saved).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: "clerk_u1", expires_at: "2027-07-01T12:00:00.000Z" })
    );
  });
});
