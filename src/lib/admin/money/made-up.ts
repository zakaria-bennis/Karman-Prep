// Which accounts are made up: the test and sample people of our own databases (test_, dev_seed_). Clerk gives
// every real sign-in an id that begins with "user_", and a deleted account keeps its id (erase_person), so its
// old payments still count. The money and the student counts leave the made-up ones out (founder, 2026-12-25:
// Today showed $6,831 and no sale).
import type { createAdminClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/db/read-all";

type Admin = ReturnType<typeof createAdminClient>;

/** For a query on users: `.like(...REAL_SIGN_IN)`. */
export const REAL_SIGN_IN = ["clerk_id", "user\\_%"] as const;

/** By the sign-in id alone. Nobody (null) is not called made up. */
export const isReal = (clerkId: string | null) => clerkId === null || clerkId.startsWith("user_");
const ROW_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-/i;

/** Tells whether a payment, plan or session belongs to a made-up account, by its sign-in id or its users.id.
 *  A row with nobody on it, or a users.id nobody holds any more, is not called made up: real money is never
 *  hidden by a doubt. */
export async function readMadeUp(db: Admin): Promise<(who: string | null) => boolean> {
  const rows = await readAll<{ id: string }>((from, to) =>
    db
      .from("users")
      .select("id")
      .not("clerk_id", "like", REAL_SIGN_IN[1])
      .order("id")
      .range(from, to)
  );
  const ids = new Set(rows.map((r) => r.id));
  return (who) => (who && ROW_ID.test(who) ? ids.has(who) : !isReal(who));
}
