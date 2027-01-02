"use server";
// A strategy quiz left halfway, kept with the account so it goes on from the phone to the laptop.
import { z } from "zod";
import { mergePrefs, ownStudent, portalDb } from "@/lib/portal/own-student";
import { skill72 } from "@/lib/skills/ids72";
import { leftKey, type KeptLeft } from "./strategy-left";
import { leftSchema } from "./strategy-left-schema";

const skillSchema = z
  .string()
  .max(80)
  .refine((id) => !!skill72(id));
const saveSchema = z.object({ skillId: skillSchema, left: leftSchema.nullable() }).strict();

/** What the account holds; `ok: false` when it could not be read. */
export async function actionStrategyLeft(
  skillId: string
): Promise<{ ok: true; left: KeptLeft | null } | { ok: false }> {
  const skill = skillSchema.safeParse(skillId);
  if (!skill.success) return { ok: false };
  const who = await ownStudent();
  if (!who.ok) return { ok: false };
  const { data, error } = await portalDb()
    .from("student_settings")
    .select("prefs")
    .eq("user_id", who.student.id)
    .maybeSingle();
  if (error) return { ok: false };
  const prefs = (data as { prefs?: Record<string, unknown> | null } | null)?.prefs;
  const left = leftSchema.safeParse(prefs?.[leftKey(skill.data)]);
  return { ok: true, left: left.success ? left.data : null };
}

/** Keeps it, or (null) lets it go once the quiz is finished. */
export async function actionKeepStrategy(
  /** The rest of the check is saveSchema's. */
  input: { skillId: string; left: KeptLeft | null }
): Promise<{ ok: boolean }> {
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const who = await ownStudent();
  if (!who.ok) return { ok: false };
  const { skillId, left } = parsed.data;
  if (left) {
    // open in two tabs or on two devices: the first answer given stands, as in every other quiz
    const kept = await actionStrategyLeft(skillId);
    if (!kept.ok) return { ok: false };
    const was = kept.left;
    if (was?.of === left.of && was.answers.length === left.answers.length)
      left.answers = left.answers.map((a, i) => (was.answers[i] as typeof a) ?? a);
  }
  return { ok: (await mergePrefs(who.student.id, { [leftKey(skillId)]: left })).ok };
}
