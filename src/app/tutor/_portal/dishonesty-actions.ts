"use server";

// "Possible academic dishonesty detected": the card on a tutor's student page, the note on the
// roster, and "Not an issue". Only the student's own Karman tutor or an admin reaches any of it; students and
// parents never do. Nothing here changes a grade, a level, a score or access. While the switch is off
// (src/lib/integrity/switch.ts) nothing is read or written. The bar is in
// src/lib/integrity/verdict.ts; the rules in docs/integrity/signals.md.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { leadsClass, mayTeach, tutorCaller, type TutorCaller } from "@/lib/tutor-portal/access";
import { loadDishonesty, type Dishonesty } from "@/lib/integrity/load";
import { DISHONESTY_CHECK_ON } from "@/lib/integrity/switch";
import type { Done } from "./actions";

const NOT_YOURS = "This student isn't one of yours.";
/** Who is shown the alert: Karman's own tutors and admins. Outside tutors on the affiliate plan
 *  are not (review, 2026-12-17); add "affiliate_tutor" here to show them too. */
const SEES_ALERT: ReadonlySet<TutorCaller["role"]> = new Set(["tutor", "admin"]);
const viewer = (c: TutorCaller) => ({ userId: c.userId, admin: c.role === "admin" });
const clerkId = z.string().trim().min(1).max(128);
const uuid = z.string().uuid();
/** The roster asks about this many students at most. */
const ROSTER_MAX = 60;
/** Students checked at once on the roster (a Worker opens six connections at a time). */
const ROSTER_GROUP = 4;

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
  if (!SEES_ALERT.has(caller.role)) return { ok: true, value: null };
  const { clerkId: id, cohortId } = parsed.data;
  if (!(await mayTeach(caller, id))) return { ok: false, error: NOT_YOURS };
  const classmates = cohortId !== null && (await leadsClass(caller, cohortId));
  return { ok: true, value: await loadDishonesty(id, { classmates, viewer: viewer(caller) }) };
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
  if (!SEES_ALERT.has(caller.role)) return { ok: true, value: [] };
  // a few students at once, not one after another: each check waits on several reads in turn
  const ids = [...new Set(parsed.data.clerkIds)];
  const flagged: string[] = [];
  for (let i = 0; i < ids.length; i += ROSTER_GROUP) {
    const shown = await Promise.all(
      ids
        .slice(i, i + ROSTER_GROUP)
        .map(async (id) =>
          (await mayTeach(caller, id)) &&
          (await loadDishonesty(id, { classmates: false, viewer: viewer(caller) }))
            ? id
            : null
        )
    );
    for (const id of shown) if (id) flagged.push(id);
  }
  return { ok: true, value: flagged };
}

/** "Not an issue": the card stays away for this person only, until evidence newer than `through`
 *  comes in. Another tutor and every admin still see it; an admin sees who dismissed it. */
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
  if (!SEES_ALERT.has(caller.role)) return { ok: false, error: NOT_YOURS };
  if (caller.readOnly)
    return { ok: false, error: "You're viewing as this tutor, so nothing can be changed." };
  if (!(await mayTeach(caller, parsed.data.clerkId))) return { ok: false, error: NOT_YOURS };
  const { error } = await (createAdminClient() as unknown as SupabaseClient)
    .from("integrity_dismissals")
    // a new row each time, never an overwrite: it hides the card for this person only
    .insert({
      student_id: parsed.data.clerkId,
      through: new Date(parsed.data.through).toISOString(),
      dismissed_by: caller.userId,
    });
  return error
    ? { ok: false, error: "That didn't save. Try again." }
    : { ok: true, value: undefined };
}
