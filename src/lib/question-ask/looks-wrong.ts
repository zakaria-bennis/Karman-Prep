import "server-only";
/*
 * A student presses "This looks wrong" under one of the tutor's answers. Answers are not stored, so what was
 * asked and answered comes back from their screen; it is only ever read by the founder, who judges it
 * against the question itself.
 */
import { z } from "zod";
import { aiOn } from "@/lib/ai/switches";
import { soundsInDanger } from "@/lib/moderation/danger";
import { later } from "@/lib/reserve/notify";
import { withinLimit } from "@/lib/security/rate-limit";
import { answeredBy, skillAndStudent, tellTeam } from "./ask";
import { keepDoubt } from "./doubts";
import { MAX_ASK } from "./model";

export const looksWrongInput = z
  .object({
    runId: z.string().uuid().optional(),
    remixId: z.string().uuid().optional(),
    questionId: z.string().uuid(),
    seed: z.string().max(200).optional(),
    asked: z.string().trim().min(1).max(MAX_ASK),
    reply: z.string().trim().min(1).max(4000),
  })
  .strict();
export type LooksWrongInput = z.infer<typeof looksWrongInput>;

/** Whether a person will look at it. */
export async function answerLooksWrong(
  studentId: string,
  input: LooksWrongInput
): Promise<boolean> {
  if (!(await aiOn("tutor", studentId))) return false;
  const given = await answeredBy(studentId, input);
  if (!given || !(await withinLimit("form", studentId))) return false;
  // words like these are never kept: a person is told at once
  if (soundsInDanger(input.asked)) {
    // the email goes once this has answered: it is a server action, and the next Submit waits for it
    await later(() => tellTeam(studentId));
    return true;
  }
  const { skillId, userId } = await skillAndStudent(studentId, given);
  await keepDoubt(
    {
      studentId,
      questionId: given.sourceId,
      remixId: input.remixId ?? null,
      skillId,
      seed: input.seed ?? null,
      asked: input.asked,
      reply: input.reply,
    },
    userId
  );
  return true;
}
