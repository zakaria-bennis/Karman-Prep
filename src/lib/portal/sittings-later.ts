import "server-only";
/* What follows the portal's first screen: the newest page of past sittings, where the earlier ones start, and
 * every mistake still to put right. Never rejects: a read that fails is told ("didn't load"). */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SittingsRead } from "./data";
import { readLedger } from "./mistake-ledger";
import type { DrawSittings } from "./mistakes";
import type { StudentRows } from "./student-rows";

export async function sittingsLater(
  db: SupabaseClient,
  rows: StudentRows,
  sittings: Promise<DrawSittings>,
  dayOf: (at: string) => number,
  zone: string
): Promise<SittingsRead> {
  try {
    const [draw, mistakes] = await Promise.all([sittings, readLedger(db, rows)]);
    return { sittings: draw(dayOf, zone), failed: draw.failed, earlier: draw.earlier, mistakes };
  } catch (e) {
    console.error("[portal] the sittings could not be read:", e);
    return { sittings: [], failed: true };
  }
}
