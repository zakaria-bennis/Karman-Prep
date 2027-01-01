/* Going back to the code from before 2027-01-01. That code cannot read the cards a quiz now keeps (run-cards.ts):
   it would fail on every set begun since. This gives those sets whole copies of their questions again, as that code
   kept them, so a student goes on where they were. Answers, scores and coins are not touched, and the code of today
   reads both. Run by scripts/maintenance/whole-sets.ts, on the founder's word only: it rewrites saved rows. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { fromSaved } from "./run-cards";
import { readAllWords } from "./run-questions";

type Row = { id: string; started_at: string; completed_at: string | null; snapshots: unknown[] };
export type WholeSets = {
  /** Sets that keep cards. */
  found: number;
  /** Given whole copies (0 when nothing is written). */
  written: number;
  /** Changed by a student in the same moment: the next run takes them. */
  moved: number;
  /** None of their questions is in the bank any more: left as they are. */
  gone: number;
  /** Its cards could not be read: left as they are, by id. One such set never stops the others. */
  unread: string[];
  /** What the whole copies weigh, before the database presses them together. */
  bytes: number;
};

export async function makeSetsWhole(
  db: SupabaseClient,
  { write, atOnce = 25 }: { write: boolean; atOnce?: number }
): Promise<WholeSets> {
  const told: WholeSets = { found: 0, written: 0, moved: 0, gone: 0, unread: [], bytes: 0 };
  for (let after = "00000000-0000-0000-0000-000000000000"; ; ) {
    const { data, error } = await db
      .from("quiz_runs")
      .select("id, started_at, completed_at, snapshots")
      .gt("id", after)
      // a question is only ever added at the end, so a set with a card has one there
      .not("snapshots->-1->>q", "is", null)
      .order("id")
      .limit(atOnce);
    if (error) throw new Error(`The saved sets could not be read: ${error.message}`);
    const all = (data ?? []) as Row[];
    if (!all.length) return told;
    after = all[all.length - 1].id;
    const rows = all.filter((row) => {
      try {
        return !!fromSaved(row.snapshots);
      } catch {
        told.found++;
        told.unread.push(row.id);
        return false;
      }
    });
    const whole = await readAllWords(db, rows);
    for (const [i, row] of rows.entries()) {
      told.found++;
      const snapshots = whole[i].snapshots.map((q) => {
        const { card: _card, ...copy } = q as typeof q & { card?: unknown };
        return copy;
      });
      if (!snapshots.length) {
        told.gone++;
        continue;
      }
      told.bytes += Buffer.byteLength(JSON.stringify(snapshots));
      if (!write) continue;
      // only while it holds what was read: a finish takes questions off, Endless adds one
      const last = row.snapshots.length - 1;
      const { data: done, error: refused } = await db
        .from("quiz_runs")
        .update({ snapshots })
        .eq("id", row.id)
        .eq(`snapshots->${last}->>q`, (row.snapshots[last] as { q: string }).q)
        .is(`snapshots->${last + 1}`, null)
        .select("id");
      if (refused) throw new Error(`A set could not be saved: ${refused.message}`);
      if (done?.length) told.written++;
      else told.moved++;
    }
  }
}
