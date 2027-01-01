"use server";

// Whether a session of the tutor's, past its end, is over for good: Join stays until then.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { closedForGood } from "@/lib/attendance/closed";
import { createAdminClient } from "@/lib/supabase/server";
import { leadsClass, ownsBooking, tutorCaller } from "@/lib/tutor-portal/access";

const input = z.object({
  id: z.string().uuid(),
  start: z.string().datetime({ offset: true }),
  cohortId: z.string().uuid().nullable(),
});

/** Null when it could not be told. */
export async function actionSessionEnded(of: z.infer<typeof input>): Promise<boolean | null> {
  const parsed = input.safeParse(of);
  const caller = parsed.success ? await tutorCaller() : null;
  if (!parsed.success || !caller) return null;
  const { id, start, cohortId } = parsed.data;
  const d = createAdminClient() as unknown as SupabaseClient;
  if (cohortId)
    return (await leadsClass(caller, cohortId))
      ? closedForGood(d, { cohort: cohortId, start }).catch(() => null)
      : null;
  return (await ownsBooking(caller, id))
    ? closedForGood(d, { booking: id }).catch(() => null)
    : null;
}
