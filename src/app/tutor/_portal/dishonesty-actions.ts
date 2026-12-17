"use server";

// "Possible academic dishonesty detected": the card on a tutor's student page, the note on the
// roster, and "Not an issue". Only the student's tutor or an admin reaches any of it; students and
// parents never do. Nothing here changes a grade, a level, a score or access. While the switch is off
// (src/lib/integrity/switch.ts) nothing is read or written. The bar is in
// src/lib/integrity/verdict.ts; the rules in docs/integrity/signals.md.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { leadsClass, mayTeach, tutorCaller } from "@/lib/tutor-portal/access";
import { loadDishonesty, type Dishonesty } from "@/lib/integrity/load";
import { DISHONESTY_CHECK_ON } from "@/lib/integrity/switch";
import type { Done } from "./actions";

const NOT_YOURS = "This student isn't one of yours.";
const clerkId = z.string().trim().min(1).max(128);
const uuid = z.string().uuid();
/** The roster asks about this many students at most. */
const ROSTER_MAX = 60;

/** The card for one student, or null when there is nothing to tell. Classmates are compared only
 *  for a tutor who leads the student's class (or an admin). */
export async function actionDishonesty(input: {
  clerkId: string;
  cohortId: string | null;
}): Promise<Done<Dishonesty | null>> {
  if (!DISHONESTY_CHECK_ON) return { ok: true, value: null };
  const parsed = z.object({ clerkId, cohortId: uuid.nullable() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "That student wasn't found." };
  const caller = await tutorCaller();
  if (!caller) return { ok: false, error: "Sign in as a tutor to see this." };
  const { clerkId: id, cohortId } = parsed.data;
  if (!(await mayTeach(caller, id))) return { ok: false, error: NOT_YOURS };
  const classmates = cohortId !== null && (await leadsClass(caller, cohortId));
  return { ok: true, value: await loadDishonesty(id, { classmates }) };
}

/** Which of these students would show the card, for the roster. Classmates are not compared
 *  here, so the roster never names one; the card does, for the class's own tutor. */
export async function actionDishonestyRoster(input: {
  clerkIds: string[];
}): Promise<Done<string[]>> {
  if (!DISHONESTY_CHECK_ON) return { ok: true, value: [] };
  const parsed = z.object({ clerkIds: z.array(clerkId).max(ROSTER_MAX) }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Those students weren't found." };
  const caller = await tutorCaller();
  if (!caller) return { ok: false, error: "Sign in as a tutor to see this." };
  const flagged: string[] = [];
  for (const id of [...new Set(parsed.data.clerkIds)]) {
    if (!(await mayTeach(caller, id))) continue;
    if (await loadDishonesty(id, { classmates: false })) flagged.push(id);
  }
  return { ok: true, value: flagged };
}

/** "Not an issue": the card stays away until evidence newer than `through` comes in. */
export async function actionDismissDishonesty(input: {
  clerkId: string;
  through: number;
}): Promise<Done> {
  if (!DISHONESTY_CHECK_ON) return { ok: false, error: "This isn't turned on yet." };
  const parsed = z
    .object({
      clerkId,
      through: z
        .number()
        .int()
        .positive()
        .max(Date.now() + 60_000),
    })
    .safeParse(input);
  if (!parsed.success) return { ok: false, error: "That student wasn't found." };
  const caller = await tutorCaller();
  if (!caller) return { ok: false, error: "Sign in as a tutor to do that." };
  if (caller.readOnly)
    return { ok: false, error: "You're viewing as this tutor, so nothing can be changed." };
  if (!(await mayTeach(caller, parsed.data.clerkId))) return { ok: false, error: NOT_YOURS };
  const { error } = await (createAdminClient() as unknown as SupabaseClient)
    .from("integrity_dismissals")
    .upsert(
      {
        student_id: parsed.data.clerkId,
        through: new Date(parsed.data.through).toISOString(),
        dismissed_by: caller.userId,
        dismissed_at: new Date().toISOString(),
      },
      { onConflict: "student_id" }
    );
  return error
    ? { ok: false, error: "That didn't save. Try again." }
    : { ok: true, value: undefined };
}
