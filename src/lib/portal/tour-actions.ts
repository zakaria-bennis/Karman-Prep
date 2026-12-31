"use server";
/*
 * The first-run tour is seen once per account (tour/tourStore.ts), remembered in the student's saved choices, so it
 * does not open again on a new phone. Acts only on the signed-in student's own row; an admin previewing a student
 * changes nothing.
 */
import { mergePrefs, ownStudent } from "./own-student";

export async function actionTourDone(): Promise<{ ok: boolean }> {
  const who = await ownStudent();
  if (!who.ok) return { ok: false };
  return { ok: (await mergePrefs(who.student.id, { tourDone: true })).ok };
}
