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
import { createAdminClient } from "@/lib/supabase/server";
import { getAvailability, CalAdapterError } from "@/lib/integrations/cal";
import { canSelfBook, getActiveSubscription } from "@/lib/supabase/queries/bookings";

export async function GET(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const asked = req.nextUrl.searchParams.get("student");
  let clerkId = userId;
  if (asked) {
    const db = createAdminClient() as unknown as SupabaseClient;
    const who = z.string().uuid().safeParse(asked).success
      ? await bookingFor(db, userId, asked)
      : null;
    if (!who) return NextResponse.json({ error: "Not your student" }, { status: 403 });
    clerkId = who.clerkId;
  }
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
  // a longer Private session (90 or 120 minutes) asks for times with room for its length
  const length = Number(sp.get("duration"));
  const duration = length === 90 || length === 120 ? length : undefined;

  if (!eventTypeId || !dateFrom || !dateTo) {
    return NextResponse.json(
      { error: "Missing eventTypeId, dateFrom, or dateTo" },
      { status: 400 }
    );
  }

  try {
    const slots = await getAvailability({ eventTypeId, dateFrom, dateTo, timeZone, duration });
    return NextResponse.json({ slots });
  } catch (err) {
    const isAdapter = err instanceof CalAdapterError;
    console.error("[api/availability]", isAdapter ? err.toString() : err);
    return NextResponse.json(
      { error: "Failed to fetch availability" },
      { status: isAdapter && err.statusCode >= 400 && err.statusCode < 500 ? 400 : 502 }
    );
  }
}
