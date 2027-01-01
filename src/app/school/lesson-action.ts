"use server";
/*
 * "See a question" on Today, when its question did not come with the page: one question to teach the
 * skill with, from the class's homework or the bank (src/lib/school/lesson-question.ts). It reads only.
 */
import { z } from "zod";
import { classForMember, requireSchoolContext } from "@/lib/school/access";
import {
  questionFromBank,
  questionFromHomework,
  type LessonQuestion,
} from "@/lib/school/lesson-question";
import { loadClasses } from "@/lib/school/roster";
import { skill72 } from "@/lib/skills/ids72";

const asked = z.object({ classId: z.string().uuid(), skillId: z.string().max(80) }).strict();

export type LessonAnswer = { ok: true; found: LessonQuestion } | { ok: false; message: string };

export async function lessonQuestion(input: z.input<typeof asked>): Promise<LessonAnswer> {
  const ctx = await requireSchoolContext();
  const parsed = asked.safeParse(input);
  const skill = parsed.success ? skill72(parsed.data.skillId) : undefined;
  if (!parsed.success || !skill) return { ok: false, message: "That skill was not found." };
  const cls = await classForMember(ctx, parsed.data.classId);
  if (!cls) return { ok: false, message: "That class is not one of yours." };
  try {
    const now = new Date();
    const view = (await loadClasses(ctx.school.id, [cls], now)).classes[0];
    const found =
      (await questionFromHomework(view, skill.id, skill.name, now)) ??
      (await questionFromBank(cls.id, skill.id, now));
    return found
      ? { ok: true, found }
      : { ok: false, message: "There is no question on this skill yet." };
  } catch (e) {
    console.error("[school] lesson question failed", e);
    return { ok: false, message: "We couldn't open a question. Try again." };
  }
}
