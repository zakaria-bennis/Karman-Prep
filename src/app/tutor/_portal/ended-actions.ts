"use server";

// Whether a session of the tutor's, past its end, is over for good: Join stays until then. And End session, which
// makes it over on every page.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { closedForGood } from "@/lib/attendance/closed";
import { endSession } from "@/lib/attendance/ended";
import { begun, notTaught } from "@/lib/attendance/rules";
import { createAdminClient } from "@/lib/supabase/server";
import { leadsClass, ownsBooking, tutorCaller, tutorWriter } from "@/lib/tutor-portal/access";
import type { Done } from "./actions";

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

/** The tutor ended it: it is over for the student and the parents too, whatever its planned end. */
export async function actionEndSession(input: { bookingId: string }): Promise<Done> {
  const parsed = z.object({ bookingId: z.string().uuid() }).safeParse(input);
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const booking = parsed.success ? await ownsBooking(caller, parsed.data.bookingId) : null;
  if (!parsed.success || !booking) return { ok: false, error: "This session isn't one of yours." };
  if (!begun(booking.start, Date.now())) return { ok: false, error: "It hasn't started yet." };
  // canceled, or nobody came: it is over already
  if (notTaught(booking.status)) return { ok: true, value: undefined };
  const d = createAdminClient() as unknown as SupabaseClient;
  return (await endSession(d, { id: parsed.data.bookingId, start: booking.start }))
    ? { ok: true, value: undefined }
    : { ok: false, error: "That didn't save. Try again." };
}
