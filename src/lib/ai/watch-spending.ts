import "server-only";
/*
 * What the two-minute job does for the AI's day: once an hour it counts the active students, which sets how high
 * the day's stop is (day-stop.ts), and it tells the founder when the day is near its stop and when it is there.
 * A student's request never counts anybody: it reads the number kept here (ledger.ts).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { tellOnceADay } from "@/lib/chat-assistant/alert";
import { untypedAdmin } from "@/lib/school/db";
import { money, NEAR, type DayStop } from "./day-stop";
import { spentToday, stopToday } from "./ledger";

const HOUR_MS = 3_600_000;

/** At most one count an hour: the hour is taken first, so a count that fails is not tried again at once, and two
 *  jobs at the same moment make one. The number from before stays until a new one is there. */
export async function countActive(db: SupabaseClient, now: number): Promise<void> {
  const { data, error } = await db
    .from("ai_active_students")
    .update({ tried_at: new Date(now).toISOString() })
    .eq("id", 1)
    .lte("tried_at", new Date(now - HOUR_MS).toISOString())
    .select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) return;
  const counted = await db.rpc("count_active_students");
  if (counted.error) throw new Error(counted.error.message);
}

const RESTS =
  "the tutor, talking to it, Check my work, Try one like it, session notes, session statuses, homework picks, recap drafts and the sorting of contact messages";
const GOES_ON =
  "The check on chat messages goes on, whatever the day has cost. So do the chat at night, the questions on the website, reply drafts and score reports.";

/** The email for where the day stands, or null. */
export function emailFor(spent: number, stop: DayStop): Parameters<typeof tellOnceADay> | null {
  if (stop.micros <= 0 || spent < stop.micros * NEAR) return null;
  const facts = [`Today's stop is ${money(stop.micros)}. ${stop.why}`, ""];
  const change = "To change the numbers, ask Claude. They are three settings on the live site.";
  return spent >= stop.micros
    ? [
        "ai-day-reached",
        "Karman's AI has reached today's stop",
        [
          `The AI has cost ${money(spent)} today.`,
          ...facts,
          `Resting until midnight Central: ${RESTS}. Students read that Karman can't answer right now.`,
          GOES_ON,
          "",
          change,
        ],
      ]
    : [
        "ai-day-near",
        `Karman's AI has used ${NEAR * 100} percent of today's money`,
        [
          `The AI has cost ${money(spent)} today.`,
          ...facts,
          `If it gets there, these rest until midnight Central: ${RESTS}.`,
          GOES_ON,
          "",
          change,
        ],
      ];
}

/** One run of the job. Never throws. */
export async function watchSpending(
  db: () => SupabaseClient = untypedAdmin,
  now = Date.now()
): Promise<void> {
  try {
    await countActive(db(), now);
  } catch (error) {
    console.error("[ai] the active students were not counted:", (error as Error).message);
  }
  try {
    const [spent, stop] = await Promise.all([spentToday(db, now), stopToday(db)]);
    const email = emailFor(spent, stop);
    if (email) await tellOnceADay(...email);
  } catch (error) {
    console.error("[ai] the day's spending was not watched:", (error as Error).message);
  }
}
