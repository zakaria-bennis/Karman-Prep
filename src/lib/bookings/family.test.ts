// Who a session may be booked for: the student signed in, or a student connected to the parent signed in.
import { beforeEach, describe, expect, it, vi } from "vitest";

const uuids = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/queries/bookings", () => ({ getUserUuidByClerkId: uuids }));

import type { SupabaseClient } from "@supabase/supabase-js";
import { bookingFor, isParentOf } from "./family";

/** A database with these parent links and these students. */
function db(links: [string, string][], clerk: Record<string, string>, broken = false) {
  return {
    from(table: string) {
      const by: Record<string, string> = {};
      const q = {
        select: () => q,
        eq: (column: string, value: string) => ((by[column] = value), q),
        limit: () => q,
        maybeSingle: async () => {
          if (broken) return { data: null, error: { message: "down" } };
          if (table === "users")
            return { data: clerk[by.id] ? { clerk_id: clerk[by.id] } : null, error: null };
          const found = links.some(([p, s]) => p === by.parent_user_id && s === by.student_user_id);
          return { data: found ? { student_user_id: by.student_user_id } : null, error: null };
        },
      };
      return q;
    },
  } as unknown as SupabaseClient;
}

beforeEach(() => {
  uuids.mockReset();
  uuids.mockImplementation(async (clerkId: string) => ({ mom: "p1", kid: "s1" })[clerkId] ?? null);
});

describe("bookingFor", () => {
  const family = db([["p1", "s1"]], { s1: "kid", s2: "stranger" });

  it("is the student signed in, with no student named or their own", async () => {
    const me = { studentUuid: "s1", clerkId: "kid", callerUuid: "s1", byParent: false };
    expect(await bookingFor(family, "kid")).toEqual(me);
    expect(await bookingFor(family, "kid", "s1")).toEqual(me);
  });

  it("is a student connected to the parent signed in, on the student's own account", async () => {
    expect(await bookingFor(family, "mom", "s1")).toEqual({
      studentUuid: "s1",
      clerkId: "kid",
      callerUuid: "p1",
      byParent: true,
    });
  });

  it("is nobody for another family's student, one student asking for another, or an unknown account", async () => {
    expect(await bookingFor(family, "mom", "s2")).toBeNull();
    expect(await bookingFor(family, "kid", "s2")).toBeNull();
    expect(await bookingFor(family, "who", "s1")).toBeNull();
  });
});

describe("isParentOf", () => {
  it("never answers from a read that failed", async () => {
    await expect(isParentOf(db([], {}, true), "p1", "s1")).rejects.toThrow("could not be read");
  });
});
