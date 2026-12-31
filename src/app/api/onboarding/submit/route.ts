// ============================================================
// POST /api/onboarding/submit
//
// Receives the questionnaire payload, persists the answers and sets
// onboarding_completed_at. Nobody is matched here: the founder places
// a Cohort student in a class (admin, Classes, "To place") and gives a
// Private student their tutor after the call (founder, 2026-12-30;
// admin, Today: "no tutor yet"). Until then the portal says "Matching
// you with a tutor" (src/lib/portal/placement-pending.ts).
//
// Required fields per tier:
//   ALL                 hs_year, and the test: test_type (SAT or PSAT) with
//                       sat_test_date (null = not registered yet)
//   Private + Elite     available_days, available_times, time_zone
// Other fields are optional. Optional fields with a value are
// validated for shape (range, enum) but not for presence.
// ============================================================

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { createAdminClient } from "@/lib/supabase/server";
import { getActiveSubscription, getUserUuidByClerkId } from "@/lib/supabase/queries/bookings";
import { onboardingPayloadSchema } from "../schemas";
import { saveSatDate } from "@/lib/student/save-sat-date";

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = onboardingPayloadSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request body", issues: parsed.error.issues },
      { status: 400 }
    );
  }
  const body = parsed.data;
  const testType = body.testType ?? "sat";

  const sub = await getActiveSubscription(userId);
  if (!sub) {
    return NextResponse.json(
      { error: "No active subscription — onboarding requires a paid plan." },
      { status: 403 }
    );
  }

  // Tier-conditional rule: Private/Elite must declare availability.
  // Zod can't enforce this without the DB lookup, so it lives here.
  if (sub.tier === "private" || sub.tier === "elite") {
    if (!body.availableDays || body.availableDays.length === 0) {
      return NextResponse.json(
        { error: "availableDays required for Private/Elite" },
        { status: 400 }
      );
    }
    if (!body.availableTimes || body.availableTimes.length === 0) {
      return NextResponse.json(
        { error: "availableTimes required for Private/Elite" },
        { status: 400 }
      );
    }
    if (!body.timeZone) {
      return NextResponse.json({ error: "timeZone required for Private/Elite" }, { status: 400 });
    }
  }

  const studentUuid = await getUserUuidByClerkId(userId);
  if (!studentUuid) {
    return NextResponse.json({ error: "User profile not found" }, { status: 404 });
  }

  const supa = createAdminClient();

  // The questionnaire is answered once. After that the SAT date changes only on the account page:
  // this route would otherwise save a date unchecked against an ended purchase (review, 2026-12-08).
  // The questionnaire page sends a finished student to the portal, so only a stale tab gets here.
  const { data: me, error: meErr } = await supa
    .from("users")
    .select("onboarding_completed_at")
    .eq("id", studentUuid)
    .maybeSingle();
  if (meErr) return NextResponse.json({ error: "Failed to save answers" }, { status: 500 });
  // a questionnaire left open in another tab (founder's words, 2026-12-08)
  if (me?.onboarding_completed_at)
    return NextResponse.json(
      { ok: false, error: "You've already finished setting up. Open your portal." },
      { status: 409 }
    );

  // Persist all answers first, through the one writer of the SAT date (src/lib/student/
  // save-sat-date.ts): the account page's check (a date after today in Central, and for the SAT one
  // of College Board's dates), and no clearing of a date whose SAT day has begun. The words here are
  // this form's own.
  const saved = await saveSatDate(
    userId,
    { testType, testDate: body.satTestDate ?? null, source: "onboarding" },
    {
      goal_sat_score: body.goalSatScore ?? null,
      hs_year: body.hsYear,
      recent_sat_math: body.recentSatMath ?? null,
      recent_sat_reading: body.recentSatReading ?? null,
      recent_sat_time_pressure: body.recentSatTimePressure ?? null,
      psat_score: body.psatScore ?? null,
      available_days: body.availableDays ?? null,
      available_times: body.availableTimes ?? null,
      time_zone: body.timeZone ?? null,
      parent_email_collected: body.parentEmail ?? null,
      parent_phone_collected: body.parentPhone ?? null,
      heard_about_karman: body.heardAboutKarman ?? null,
    }
  );
  if (!saved.ok) {
    if (saved.why === "invalid" || saved.why === "passed")
      return NextResponse.json({ error: "Pick an upcoming test date." }, { status: 400 });
    console.error("[onboarding/submit] user update failed:", saved.why);
    return NextResponse.json({ error: "Failed to save answers" }, { status: 500 });
  }

  await supa
    .from("users")
    .update({ onboarding_completed_at: new Date().toISOString() })
    .eq("id", studentUuid);

  return NextResponse.json({ ok: true, tier: sub.tier });
}
