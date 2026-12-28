import "server-only";
import { after } from "next/server";
import { learnPaceNorms, recalibrateForm } from "./calibration";

/** An exam that has just ended teaches its questions' difficulty and the pace norms, after the student has their
 *  result (never delays it). Called wherever a sitting can be found to have ended: only the first to notice is told
 *  so (`finishedNow`), and no one asks again. */
export function learnLater(form: number, finishedNow: boolean) {
  if (!finishedNow) return;
  after(async () => {
    try {
      await recalibrateForm(form);
      await learnPaceNorms();
    } catch (error) {
      console.error("[exams] calibration", error instanceof Error ? error.message : error);
    }
  });
}
