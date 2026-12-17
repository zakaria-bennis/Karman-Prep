"use server";

// ============================================================
// Server actions for the Booking calendar on the tutor portal's account page.
//
// pickCalEventTypeAction — saves the tutor's choice from the
// dropdown shown after OAuth when keyword auto-match didn't find
// exactly one Karman event-type.
//
// All actions:
//   · Require the Karman tutor themself (tutorWriter): signed in, and not an admin only viewing.
//   · Validate the input via Zod.
//   · Re-fetch the tutor's event-types using their stored access
//     token so a client can't fabricate an event-type-id we'd
//     blindly trust — the picked id must exist in the tutor's
//     own Cal account.
// ============================================================

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { tutorWriter } from "@/lib/tutor-portal/access";
import { getValidCalAccessToken, setCalEventType } from "@/lib/supabase/queries/cal-oauth";
import { listEventTypes } from "@/lib/integrations/cal/oauth";

const pickEventTypeSchema = z.object({
  eventTypeId: z.number().int().positive(),
});

export async function pickCalEventTypeAction(input: { eventTypeId: number }): Promise<void> {
  // the tutor themself: an admin only viewing as them changes nothing (before, this used the
  // admin's own sign-in, so the pick was saved to the admin's own calendar)
  const caller = await tutorWriter();
  if (typeof caller === "string") throw new Error(caller);
  if (caller.kind !== "staff") throw new Error("Forbidden");

  const parsed = pickEventTypeSchema.parse(input);
  const tutorUuid = caller.userId;

  const accessToken = await getValidCalAccessToken(tutorUuid);
  if (!accessToken) throw new Error("Your Cal connection expired. Connect again.");

  const eventTypes = await listEventTypes(accessToken);
  const target = eventTypes.find((ev) => ev.id === parsed.eventTypeId);
  if (!target) {
    throw new Error(
      "That event-type isn't in your Cal account anymore. Refresh the page and pick again."
    );
  }

  await setCalEventType({
    tutorUserId: tutorUuid,
    eventTypeId: target.id,
    eventTypeTitle: target.title,
  });
  revalidatePath("/tutor");
}
