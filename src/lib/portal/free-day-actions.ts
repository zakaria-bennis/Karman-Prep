"use server";

/*
 * The streak's free day is introduced once per account (flame/FreeDay.tsx on Today), remembered in the
 * student's saved choices. Acts only on the signed-in student's own row; an admin previewing a student
 * changes nothing.
 */
import { FREE_DAY_SHOWN } from "@/lib/student/streak";
import { mergePrefs, ownStudent } from "./own-student";

export async function actionFreeDayShown(): Promise<{ ok: boolean }> {
  const who = await ownStudent();
  if (!who.ok) return { ok: false };
  return { ok: (await mergePrefs(who.student.id, { [FREE_DAY_SHOWN]: true })).ok };
}
