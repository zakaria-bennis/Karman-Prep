"use server";
// Puts away the word that a plan has ended, on the signed-in student's own account. An admin looking as the
// student changes nothing.
import { z } from "zod";
import { mergePrefs, ownStudent } from "./own-student";
import { PLAN_END_SEEN } from "./plan-word";

const keySchema = z.string().regex(/^(pro|cohort|school|tutor):\d{4}-\d{2}-\d{2}$/);

export async function actionPlanEndSeen(raw: unknown): Promise<{ ok: boolean }> {
  const key = keySchema.safeParse(raw);
  if (!key.success) return { ok: false };
  const who = await ownStudent();
  if (!who.ok) return { ok: false };
  return { ok: (await mergePrefs(who.student.id, { [PLAN_END_SEEN]: key.data })).ok };
}
