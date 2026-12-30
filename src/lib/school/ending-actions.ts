"use server";
// Puts away the word that a school's time is ending, on the signed-in student's own account. An admin looking
// as the student changes nothing.
import { z } from "zod";
import { mergePrefs, ownStudent } from "@/lib/portal/own-student";
import { ENDING_SEEN } from "./ending";

const keySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}:(month|week)$/);

export async function actionEndingSeen(raw: unknown): Promise<{ ok: boolean }> {
  const key = keySchema.safeParse(raw);
  if (!key.success) return { ok: false };
  const who = await ownStudent();
  if (!who.ok) return { ok: false };
  return { ok: (await mergePrefs(who.student.id, { [ENDING_SEEN]: key.data })).ok };
}
