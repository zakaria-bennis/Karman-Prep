"use server";
/* A lesson on the study plan counts as done once the student finishes it, and a pack of flashcards once its
 * pile is empty: neither keeps a run of its own. Everything else on the plan is done when its run is
 * finished (work.ts). Work done ahead of its day is said here too, whatever it is, to join today's list. */
import { safeTimeZone } from "@/lib/daily-ten/day";
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { untypedAdmin } from "@/lib/school/db";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { dayKey } from "@/lib/student/streak";
import { addDayKey } from "@/lib/dates/calendar-days";
import { skill72 } from "@/lib/skills/ids72";
import { isPackId } from "@/lib/vocabulary/packs";
import { ALL_MISTAKES, type TaskType } from "./engine";
import { finishAhead, finishPlanTask } from "./finish";

const input = z.object({
  taskId: z.string().regex(/^(lesson|cards|set|review|trial):[a-z0-9-]{1,80}:\d{4}-\d{2}-\d{2}$/),
  /** A time trial's skills. */
  skills: z.array(z.string().max(80)).min(1).max(3).optional(),
});

/** The page steps no further than the end of next week. */
const DAYS_AHEAD = 13;

const known = (type: TaskType, id: string) =>
  type === "cards" ? isPackId(id) : !!skill72(id) || (type === "review" && id === ALL_MISTAKES);

export async function planTaskDoneAction(raw: unknown): Promise<{ ok: boolean }> {
  const parsed = input.safeParse(raw);
  const { userId } = await safeAuth();
  if (!parsed.success || !userId) return { ok: false };
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(userId);
  if (isImpersonating) return { ok: true };
  const db = untypedAdmin();
  const { data: me } = await db
    .from("users")
    .select("id, time_zone")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (!me) return { ok: false };
  const { taskId, skills } = parsed.data;
  const [type, skillId, day] = taskId.split(":") as [TaskType, string, string];
  const zone = safeTimeZone(me.time_zone as string | null);
  const today = dayKey(Date.now(), zone);
  if (day > today) {
    if (
      day > addDayKey(today, DAYS_AHEAD) ||
      ![skillId, ...(skills ?? [])].every((id) => known(type, id))
    )
      return { ok: false };
    return { ok: await finishAhead(db, me.id as string, { type, skillId, skills }, zone) };
  }
  // on today's own list a set, a review or a trial is done by its run alone
  if (type !== "lesson" && type !== "cards") return { ok: false };
  return { ok: await finishPlanTask(db, me.id as string, (t) => t.id === taskId, zone) };
}
