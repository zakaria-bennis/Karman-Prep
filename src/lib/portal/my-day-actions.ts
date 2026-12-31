"use server";

/* One day of a student's work for their own Schedule: the report their parents get (lib/parent/daily-report.ts), for
 * the student whose portal is open (an admin previewing one sees what they see). Reads only. What the tutor wrote to
 * the parents is left out: it never reaches the student. */
import { z } from "zod";
import { isDayKey, loadDailyReport, type DailyReport } from "@/lib/parent/daily-report";
import { TOP_LEVEL } from "@/lib/play/mastery";
import { improvedOn, raised } from "@/lib/skills/moves";
import { dayZoneOf } from "@/lib/student/own-day";
import { readMoves } from "@/lib/skills/moves-server";
import { portalDb, viewedStudent } from "./own-student";

const schema = z.object({ day: z.string().refine(isDayKey).nullable() }).strict();

export interface MyDay {
  report: DailyReport;
  today: string;
  /** The skills that reached Platinum that day, whatever their level now. */
  raised: string[];
  /** How many skills went up a level that day, the student's own. */
  improved: number;
}

/** Today with no day given. Null when it could not be read. */
export async function actionMyDay(input: z.input<typeof schema>): Promise<MyDay | null> {
  const asked = schema.safeParse(input);
  if (!asked.success) return null;
  try {
    const who = await viewedStudent();
    if (!who.ok) return null;
    const { id, clerkId, firstName, lastName } = who.student;
    const name = [firstName, lastName].filter(Boolean).join(" ");
    const [{ report, today }, zone, moves] = await Promise.all([
      loadDailyReport(id, { id, clerkId, firstName: firstName ?? "", name }, asked.data.day),
      dayZoneOf(clerkId),
      readMoves(portalDb(), clerkId).catch((e: unknown) => {
        console.error("[portal] level moves could not be read:", e);
        return [];
      }),
    ]);
    return {
      report: { ...report, tutorNote: null },
      today,
      raised: raised(moves, () => TOP_LEVEL)
        .filter((r) => r.day === report.day)
        .map((r) => r.name),
      improved: improvedOn(moves, report.day, zone),
    };
  } catch (e) {
    console.error("[portal] a day's report could not be read:", e);
    return null;
  }
}
