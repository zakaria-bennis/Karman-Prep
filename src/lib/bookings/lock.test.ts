// A change that ran past its own time must not let go of the lock another change has taken since.
import { expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
vi.mock("server-only", () => ({}));
import { OUTSIDE_MS } from "@/lib/integrations/outside";
import { LOCK_MS, dropLock, takeLock } from "./state";

/** One student's row, with the few filters the lock uses. */
function row() {
  let until: string | null = null;
  const from = () => ({
    update: (to: { booking_lock_until: string | null }) => {
      let ok = true;
      const q = {
        eq: (column: string, value: string) => {
          if (column === "booking_lock_until") ok = ok && until === value;
          return q;
        },
        or: (filter: string) => {
          ok = ok && (until === null || until < filter.split(".lt.")[1]);
          return q;
        },
        select: () => q,
        maybeSingle: async () => {
          if (ok) until = to.booking_lock_until;
          return { data: ok ? { id: "s" } : null, error: null };
        },
        then: (done: (v: unknown) => unknown) => q.maybeSingle().then(done),
      };
      return q;
    },
  });
  return { db: { from } as unknown as SupabaseClient, held: () => until !== null };
}

it("holds off a second change, and only its own holder lets it go", async () => {
  const { db, held } = row();
  const first = await takeLock(db, "s", 0);
  expect(await takeLock(db, "s", 1000)).toBe("busy");
  // the first one is stuck; its lock runs out and a second change starts
  const second = await takeLock(db, "s", LOCK_MS + 1);
  if (typeof first === "string" || typeof second === "string") throw new Error("not held");
  await dropLock(db, "s", first);
  expect(held()).toBe(true);
  await dropLock(db, "s", second);
  expect(held()).toBe(false);
});

it("lasts longer than the calls to other services that one change makes", () => {
  expect(LOCK_MS).toBeGreaterThanOrEqual(OUTSIDE_MS * 4);
});
