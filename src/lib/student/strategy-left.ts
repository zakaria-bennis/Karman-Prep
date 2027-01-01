// A strategy quiz left halfway, as it is kept: on the device (play/strategyLeft.ts) and with the account, in the
// student's own choices (student_settings.prefs), one key a skill. Its questions come from the lesson and are not in
// the question bank, so the saved sets (quiz_runs) have no place for it. Pure.
import { z } from "zod";

/** The letter chosen for each question, first to last (null: not answered), and the question on screen. */
export type Left = { answers: (string | null)[]; index: number };

export const leftSchema = z
  .object({
    /** Which questions they were (signOf): a lesson rewritten since starts anew. */
    of: z.string().min(1).max(12),
    answers: z
      .array(z.enum(["A", "B", "C", "D"]).nullable())
      .min(1)
      .max(5),
    index: z.number().int().min(0).max(4),
  })
  .strict();
export type KeptLeft = z.infer<typeof leftSchema>;

export const leftKey = (skillId: string) => `strategyLeft:${skillId}`;

/** Which questions they were, in a few letters. */
export function signOf(questions: readonly { text: string; choices: readonly string[] }[]): string {
  let n = 5381;
  for (const c of JSON.stringify(questions.map((q) => [q.text, q.choices])))
    n = ((n * 33) ^ c.charCodeAt(0)) >>> 0;
  return n.toString(36);
}

/** What to open with. The account is the truth: a quiz finished on the laptop is not brought back by what the phone
 *  still holds. Only what this device could not send yet (`sent` false) is laid beside it: an answer, once given, never
 *  changes, so the two add up. */
export function together(
  account: KeptLeft | null,
  device: (KeptLeft & { sent?: boolean }) | null,
  of: string,
  count: number
): Left | null {
  const fits = <T extends KeptLeft>(l: T | null) =>
    l && l.of === of && l.answers.length === count ? l : null;
  const there = fits(account);
  const here = device?.sent ? null : fits(device);
  if (!there || !here) {
    const one = there ?? here;
    return one && { answers: one.answers, index: one.index };
  }
  const many = (l: KeptLeft) => l.answers.filter(Boolean).length;
  return {
    answers: there.answers.map((a, i) => a ?? here.answers[i]),
    index: (many(here) > many(there) ? here : there).index,
  };
}
