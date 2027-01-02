// ============================================================
// GET /api/availability
//
// Returns Cal.com available slots for a given event type + window.
// Gated by Clerk auth + plan tier — only Private and Elite can hit
// it (group/small_group don't self-book). A parent asks for a student
// connected to them with ?student=<id>, on that student's plan.
// ============================================================

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { bookingFor } from "@/lib/bookings/family";
import { ownTutorEventTypes } from "@/lib/bookings/state";
import { runsInto, teachesBetween } from "@/lib/bookings/teaches";
import { createAdminClient } from "@/lib/supabase/server";
import { getAvailability, CalAdapterError } from "@/lib/integrations/cal";
import { canSelfBook, getActiveSubscription } from "@/lib/supabase/queries/bookings";

export async function GET(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const asked = req.nextUrl.searchParams.get("student");
  if (asked && !z.string().uuid().safeParse(asked).success)
    return NextResponse.json({ error: "Not your student" }, { status: 403 });
  const db = createAdminClient() as unknown as SupabaseClient;
  const who = await bookingFor(db, userId, asked);
  if (!who)
    return asked
      ? NextResponse.json({ error: "Not your student" }, { status: 403 })
      : NextResponse.json({ error: "No active subscription" }, { status: 403 });
  const clerkId = who.clerkId;
  const sub = await getActiveSubscription(clerkId);
  if (!sub) {
    return NextResponse.json({ error: "No active subscription" }, { status: 403 });
  }
  if (!canSelfBook(sub.tier)) {
    return NextResponse.json({ error: "Plan not eligible for self-booking" }, { status: 403 });
  }

  const sp = req.nextUrl.searchParams;
  const eventTypeId = sp.get("eventTypeId");
  const dateFrom = sp.get("dateFrom");
  const dateTo = sp.get("dateTo");
  const timeZone = sp.get("timeZone") ?? undefined;

  if (!eventTypeId || !dateFrom || !dateTo) {
    return NextResponse.json(
      { error: "Missing eventTypeId, dateFrom, or dateTo" },
      { status: 400 }
    );
  }
  // dates only, and a window no longer than the calendar ever asks for
  const day = /^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:\d{2})?)?$/;
  const span = Date.parse(dateTo) - Date.parse(dateFrom);
  if (!day.test(dateFrom) || !day.test(dateTo) || !(span >= 0) || span > 93 * 86_400_000)
    return NextResponse.json({ error: "Invalid dates" }, { status: 400 });
  // only the student's own tutor's calendar: the number is never passed on as sent
  const tutorId = (await ownTutorEventTypes(db, who.studentUuid)).get(eventTypeId);
  if (!tutorId) return NextResponse.json({ error: "Not your tutor's calendar" }, { status: 403 });

  try {
    const [slots, taught] = await Promise.all([
      getAvailability({ eventTypeId, dateFrom, dateTo, timeZone }),
      teachesBetween(db, tutorId, dateFrom, dateTo).catch((e) => {
        // the booking itself asks again, and refuses an hour that is taught
        console.error("[api/availability]", e);
        return [];
      }),
    ]);
    return NextResponse.json({
      slots: slots.filter((s) => !runsInto(taught, Date.parse(s.start))),
    });
  } catch (err) {
    const isAdapter = err instanceof CalAdapterError;
    console.error("[api/availability]", isAdapter ? err.toString() : err);
    return NextResponse.json(
      { error: "Failed to fetch availability" },
      { status: isAdapter && err.statusCode >= 400 && err.statusCode < 500 ? 400 : 502 }
    );
  }
}
