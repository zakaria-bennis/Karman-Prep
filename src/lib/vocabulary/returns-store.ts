import "server-only";
/* Which flashcards come back to a student and when (rules: returns.ts; table student_flashcards, migration
 * 20261227210000). The page works the next day out and sends it here, so a card answered with no connection
 * is saved later as it was; of two devices, the later answer stands. */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CardState, CardStates, CardStep } from "./returns";

/** One card as the page saves it; no state takes back a card's only answer (Undo). */
export interface CardSave {
  id: string;
  state: CardState | null;
  /** When it was answered, in ms. */
  at: number;
}

type Row = { card_id: string; step: number; due_on: string | null; answered_at: string };
const TABLE = "student_flashcards";

/** Every card this student has answered. Throws when it cannot be read. */
export async function readCardStates(db: SupabaseClient, clerkId: string): Promise<CardStates> {
  const { data, error } = await db
    .from(TABLE)
    .select("card_id, step, due_on")
    .eq("student_id", clerkId)
    // more than there are cards: 1,000 is where the database stops by itself
    .order("due_on", { ascending: true, nullsFirst: false })
    .limit(1000);
  if (error) throw error;
  return Object.fromEntries(
    ((data ?? []) as Row[]).map((r) => [r.card_id, { step: r.step as CardStep, due: r.due_on }])
  );
}

/** How many cards are back on `day`; none when it cannot be read, so the plan still loads. */
export async function countCardsBack(
  db: SupabaseClient,
  clerkId: string,
  day: string
): Promise<number> {
  try {
    const { data, error } = await db
      .from(TABLE)
      .select("card_id")
      .eq("student_id", clerkId)
      .lte("due_on", day)
      .limit(50);
    if (error) throw error;
    return data?.length ?? 0;
  } catch (error) {
    console.error("[flashcards] could not count the cards that are back", error);
    return 0;
  }
}

/** Saves the answers that are newer than what is kept. Throws when they could not be saved. */
export async function writeCardStates(
  db: SupabaseClient,
  clerkId: string,
  saves: readonly CardSave[]
): Promise<void> {
  const ids = saves.map((s) => s.id);
  const { data, error } = await db
    .from(TABLE)
    .select("card_id, answered_at")
    .eq("student_id", clerkId)
    .in("card_id", ids);
  if (error) throw error;
  const kept = new Map(
    ((data ?? []) as Row[]).map((r) => [r.card_id, Date.parse(r.answered_at)] as const)
  );
  const fresh = saves.filter((s) => s.at >= (kept.get(s.id) ?? 0));
  const rows = fresh.flatMap(({ id, state, at }) =>
    state
      ? [
          {
            student_id: clerkId,
            card_id: id,
            step: state.step,
            due_on: state.due,
            answered_at: new Date(at).toISOString(),
          },
        ]
      : []
  );
  const gone = fresh.filter((s) => !s.state).map((s) => s.id);
  if (rows.length) {
    const saved = await db.from(TABLE).upsert(rows, { onConflict: "student_id,card_id" });
    if (saved.error) throw saved.error;
  }
  if (gone.length) {
    const cut = await db.from(TABLE).delete().eq("student_id", clerkId).in("card_id", gone);
    if (cut.error) throw cut.error;
  }
}
