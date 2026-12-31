"use server";
/* A parent's or a tutor's time zone, kept the first time it is known, as a student's is (settings-actions.ts): their
 * emails say every time in it. */
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { storeTimeZone } from "@/lib/exams/store";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";

export async function keepZoneAction(input: unknown): Promise<{ ok: boolean }> {
  const zone = z.string().max(64).safeParse(input);
  const { userId } = await safeAuth();
  if (!zone.success || !userId) return { ok: false };
  // an admin viewing as someone is not where they are
  const { isImpersonating } = await resolveEffectiveClerkId(userId);
  if (isImpersonating) return { ok: false };
  const kept = await storeTimeZone(userId, zone.data).catch(() => null);
  return { ok: kept !== null };
}
