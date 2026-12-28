/*
 * The record of every change of a student's next test date (public.sat_date_moves, migration
 * 20261228170000), and of each yes to a later one. access-date.ts works out from it which date a purchase's
 * access follows. Written by the one writer of the date (student/save-sat-date.ts) and by
 * student/keep-pro-open.ts, only ever added to.
 *
 * A read that fails, twice, or a table that is not there yet counts as nothing recorded: the purchase then
 * follows the date on the account, as it did before. What was paid for is never taken away on a moment's fault.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { readAccount } from "@/lib/auth/account-read";
import type { SatDateMove } from "./access-date";

const TABLE = "sat_date_moves";
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}/)
  .transform((d) => d.slice(0, 10))
  .nullable();
const rowSchema = z.object({
  student_id: z.string(),
  from_date: day,
  to_date: day,
  agreed_by: z.string().nullable(),
  saved_at: z.string(),
});

const why = (e: unknown) => (e as { message?: string } | null)?.message ?? e;

/** The moves of each of these students (Clerk ids), oldest first. Never throws. */
export async function satDateMovesOf(
  db: SupabaseClient,
  clerkIds: readonly string[]
): Promise<Map<string, SatDateMove[]>> {
  const out = new Map<string, SatDateMove[]>();
  try {
    for (let i = 0; i < clerkIds.length; i += 50) {
      const ids = clerkIds.slice(i, i + 50);
      for (let from = 0; ; from += 1000) {
        const rows = z.array(rowSchema).parse(
          (await readAccount(() =>
            db
              .from(TABLE)
              .select("student_id, from_date, to_date, agreed_by, saved_at")
              .in("student_id", ids)
              .order("id")
              .range(from, from + 999)
          )) ?? []
        );
        for (const r of rows) {
          const mine = out.get(r.student_id) ?? [];
          mine.push({ from: r.from_date, to: r.to_date, agreed: !!r.agreed_by, at: r.saved_at });
          out.set(r.student_id, mine);
        }
        if (rows.length < 1000) break;
      }
    }
    return out;
  } catch (e) {
    console.error("[sat-date] the moves could not be read:", why(e));
    return new Map();
  }
}

/** Adds one move, or a yes to the date already saved. False when it could not be kept (logged). */
export async function recordSatDateMove(
  db: SupabaseClient,
  move: {
    clerkId: string;
    from: string | null;
    to: string | null;
    /** users.id of the tutor or admin who agreed to `to`. */
    agreedBy: string | null;
  }
): Promise<boolean> {
  try {
    const { error } = await db.from(TABLE).insert({
      student_id: move.clerkId,
      from_date: move.from,
      to_date: move.to,
      agreed_by: move.agreedBy,
    });
    if (error) throw error;
    return true;
  } catch (e) {
    console.error("[sat-date] the move was not recorded:", why(e));
    return false;
  }
}
