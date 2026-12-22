"use server";
/* A lesson on the study plan counts as done once the student finishes it, and a pack of flashcards once its
 * last card is reached: neither keeps a run of its own. Everything else on the plan is done when its run is
 * finished (work.ts). */
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { untypedAdmin } from "@/lib/school/db";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { finishPlanTask } from "./finish";

const input = z.object({
  taskId: z.string().regex(/^(lesson|cards):[a-z0-9-]{1,80}:\d{4}-\d{2}-\d{2}$/),
});

export async function planTaskDoneAction(raw: unknown): Promise<{ ok: boolean }> {
  const parsed = input.safeParse(raw);
  const { userId } = await safeAuth();
  if (!parsed.success || !userId) return { ok: false };
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(userId);
  if (isImpersonating) return { ok: true };
  const db = untypedAdmin();
  const { data: me } = await db.from("users").select("id").eq("clerk_id", clerkId).maybeSingle();
  if (!me) return { ok: false };
  return { ok: await finishPlanTask(db, me.id as string, (t) => t.id === parsed.data.taskId) };
}
