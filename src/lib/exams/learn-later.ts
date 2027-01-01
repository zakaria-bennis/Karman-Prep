import "server-only";
import { after } from "next/server";
import { untypedAdmin } from "@/lib/school/db";
import { learnPaceNorms, recalibrateForm } from "./calibration";

/** Each time reads every answer there is, so it is done once a day, not after each exam: with a thousand finished
 *  exams that was 10 MB a time, and a school that finishes together asked for it at the same moment (crowd test,
 *  2027-01-01). Nothing is missed: the next time reads what came since as well. */
export const LEARN_EVERY_MS = 24 * 60 * 60_000;

/** True for one caller a day for each name (job_runs). Two at the same moment: one of them. When that cannot be
 *  read it is nobody's turn. */
async function myTurn(name: string, now = Date.now()): Promise<boolean> {
  const runs = () => untypedAdmin().from("job_runs");
  const ran_at = new Date(now).toISOString();
  const { data, error } = await runs()
    .update({ ran_at })
    .eq("name", name)
    .lt("ran_at", new Date(now - LEARN_EVERY_MS).toISOString())
    .select("name");
  if (error) return false;
  if ((data as unknown[] | null)?.length) return true;
  // never done yet; the name is there already when it was done today
  return !(await runs().insert({ name, ran_at })).error;
}

/** An exam that has just ended teaches its questions' difficulty and the pace norms, after the student has their
 *  result (never delays it). Called wherever a sitting can be found to have ended: only the first to notice is told
 *  so (`finishedNow`), and no one asks again. */
export function learnLater(form: number, finishedNow: boolean) {
  if (!finishedNow) return;
  after(async () => {
    try {
      if (await myTurn(`learn-exam-${form}`)) await recalibrateForm(form);
      if (await myTurn("learn-exam-pace")) await learnPaceNorms();
    } catch (error) {
      console.error("[exams] calibration", error instanceof Error ? error.message : error);
    }
  });
}
