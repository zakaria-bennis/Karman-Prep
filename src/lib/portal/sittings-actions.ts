"use server";

/* The Mistake Log's "Show earlier": the page of sittings before the ones already sent, for the student whose
 * portal is open (an admin previewing one sees what they see). Reads only. */
import { z } from "zod";
import { dayKey } from "@/lib/student/streak";
import type { RealSitting } from "@/app/dashboard/student/_portal/mistakeLogData";
import { readSittings, type Earlier } from "./mistakes";
import { portalDb, viewedStudent } from "./own-student";
import { between } from "./progress";

const moment = z.string().datetime({ offset: true }).nullable();
const schema = z.object({
  before: z.object({ practice: moment, exams: moment }),
  /** The day the page counts to, and its place in the student's record. */
  today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  days: z.number().int().min(0).max(20_000),
});

export type EarlierPage = { sittings: RealSitting[]; earlier: Earlier | null };

/** Null when it could not be read. */
export async function actionEarlierSittings(
  input: z.input<typeof schema>
): Promise<EarlierPage | null> {
  const asked = schema.safeParse(input);
  if (!asked.success) return null;
  const { before, today, days } = asked.data;
  try {
    const who = await viewedStudent();
    if (!who.ok) return null;
    const draw = await readSittings(portalDb(), who.student.clerkId, before);
    if (draw.failed) return null;
    return {
      sittings: draw((at) => days - between(dayKey(at), today)),
      earlier: draw.earlier,
    };
  } catch (e) {
    console.error("[portal] earlier sittings could not be read:", e);
    return null;
  }
}
