"use server";

/*
 * My SAT with several dates (part D-5): read the dates a student holds, and save the list they tick.
 * The rules are src/lib/student/sat-dates.ts. Only the signed-in student changes their own dates; an
 * admin previewing them can read, not change (own-student.ts).
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  MAX_SAT_DATES,
  readSatDates,
  rollNextSatDate,
  saveSatDates,
} from "@/lib/student/sat-dates";
import { moveRuleLine, proUntilLine } from "@/lib/plans/keep-pro-words";
import { dateAskWithHours, ownMoveLeft } from "@/lib/student/keep-pro-open";
import { ownStudent, viewedStudent, type Failure } from "./own-student";
import { emptySchema } from "./settings-schemas";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const datesSchema = z.object({ dates: z.array(z.string().regex(DAY)).max(MAX_SAT_DATES) }).strict();

/** One line on how Pro follows the dates (keep-pro-open.ts), and, while the one move is theirs, the date a later
 *  one would spend it from. */
type Pro = { pro: string | null; movesFrom: string | null };
type Dates = { ok: true; chosen: string[]; next: string | null } & Pro;

const proOf = async (clerkId: string): Promise<Pro> => {
  try {
    // a later date that waits for a yes; else, for Private, the rule before the next move
    const ask = await dateAskWithHours(clerkId);
    if (ask) return { pro: proUntilLine(ask), movesFrom: null };
    const move = await ownMoveLeft(clerkId);
    return { pro: move && moveRuleLine(move.left), movesFrom: move?.left ? move.day : null };
  } catch (e) {
    console.error("[sat-dates] how long Pro stays open was not read:", e);
    return { pro: null, movesFrom: null };
  }
};

/** The dates the student holds (today's test day included) and which is next. Moves "next" on
 *  first when the saved one is behind them. */
export async function actionSatDates(input: unknown): Promise<Dates | Failure> {
  if (!emptySchema.safeParse(input).success) return { ok: false, error: "Try that again." };
  const who = await viewedStudent();
  if (!who.ok) return who;
  try {
    // an admin looking at the student's portal reads the dates and moves nothing
    if (who.previewing) {
      const { chosen, next } = await readSatDates(who.student.id);
      return { ok: true, chosen, next, ...(await proOf(who.student.clerkId)) };
    }
    const dates = await rollNextSatDate(who.student.clerkId, who.student.id);
    return { ok: true, ...dates, ...(await proOf(who.student.clerkId)) };
  } catch (e) {
    console.error("[sat-dates] read failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "Your dates didn't load. Try again in a moment." };
  }
}

/** Saves the full list the student ticked. */
export async function actionSaveSatDates(input: unknown): Promise<Dates | Failure> {
  const parsed = datesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Pick dates from the list." };
  const who = await ownStudent();
  if (!who.ok) return who;
  const saved = await saveSatDates(who.student.clerkId, parsed.data.dates);
  if (!saved.ok) {
    if (saved.why === "invalid" && saved.problem) return { ok: false, error: saved.problem };
    if (saved.why === "passed") return { ok: false, error: "That date has passed. Pick another." };
    if (saved.why === "many") return { ok: false, error: `Pick up to ${MAX_SAT_DATES} dates.` };
    return { ok: false, error: "That didn't save. Try again in a moment." };
  }
  revalidatePath("/dashboard/student", "layout");
  return { ...saved, ...(await proOf(who.student.clerkId)) };
}
