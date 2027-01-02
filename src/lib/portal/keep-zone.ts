"use server";
/* The time zone of the device a signed-in student, parent or tutor is on (useKeepZone.ts), kept with their account:
 * their days and every email go by it. */
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { followZone } from "@/lib/student/follow-zone";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";

export async function keepZoneAction(input: unknown): Promise<{ ok: boolean }> {
  const zone = z.string().max(64).safeParse(input);
  const { userId } = await safeAuth();
  if (!zone.success || !userId) return { ok: false };
  // an admin viewing as someone is not where they are
  const { isImpersonating } = await resolveEffectiveClerkId(userId);
  if (isImpersonating) return { ok: false };
  const kept = await followZone(userId, zone.data).catch((e: unknown) => {
    console.error("[zone] not kept:", (e as Error)?.message);
    return null;
  });
  return { ok: kept !== null };
}
