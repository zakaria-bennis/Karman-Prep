// ============================================================
// POST /api/onboarding/submit
//
// Receives the questionnaire payload, persists the answers, matches
// a Private student with a tutor, sets onboarding_completed_at, and
// returns the result to the client for confirmation. A Cohort
// student is never placed here: the founder places each one in a
// class from admin (Classes, "To place"). This is not a failure, so
// no alert is sent; the portal shows the waiting state ("Matching you
// with a tutor") for a Cohort student with no class
// (src/lib/portal/placement-pending.ts) until then.
//
// Required fields per tier:
//   ALL                 hs_year, and the test: test_type (SAT or PSAT) with
//                       sat_test_date (null = not registered yet)
//   Private + Elite     available_days, available_times
// Other fields are optional. Optional fields with a value are
// validated for shape (range, enum) but not for presence.
// ============================================================

import { livedZone } from "@/lib/mail/session-at";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { createAdminClient } from "@/lib/supabase/server";
import { getActiveSubscription, getUserUuidByClerkId } from "@/lib/supabase/queries/bookings";
import { assignTutorOneToOne } from "@/lib/onboarding/placement";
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
  }

  const studentUuid = await getUserUuidByClerkId(userId);
  if (!studentUuid) {
    return NextResponse.json({ error: "User profile not found" }, { status: 404 });
  }

  const supa = createAdminClient();
  // the browser's own; the portal keeps it from here on (student/follow-zone.ts)
  const zone = livedZone(body.timeZone);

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
      ...(zone ? { time_zone: zone } : {}),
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

  // A Private student is matched with a tutor here. A failure (a throw
  // or no tutor free) flags the student for admin follow-up rather than
  // leaving them unmatched: the dashboard shows "Matching you with a
  // tutor" and the admin gets an email (audit #10). A Cohort student
  // is not a failure: they wait for the founder, who sees them under
  // Classes, "To place", and the portal shows them waiting.
  let placementSummary: Record<string, unknown> = {};
  let placementFailed = false;
  let placementFailureReason: string | null = null;
  try {
    if (sub.tier === "small_group") {
      placementSummary = { waiting: true };
    } else if (sub.tier === "private" || sub.tier === "elite") {
      const r = await assignTutorOneToOne({
        studentUuid,
        availableDays: body.availableDays,
        availableTimes: body.availableTimes,
      });
      if (r) {
        placementSummary = { tutorUuid: r.tutorUuid, matchedAvailability: r.matchedAvailability };
      } else {
        placementSummary = { warning: "No tutors available — admin will assign manually" };
        placementFailed = true;
        placementFailureReason = `No tutor available matching student availability (tier=${sub.tier})`;
      }
    }
  } catch (err) {
    console.error("[onboarding/submit] placement failed:", err);
    placementSummary = { error: "Auto-placement failed; admin will resolve" };
    placementFailed = true;
    placementFailureReason = err instanceof Error ? err.message : "Unknown placement error";
  }

  // Mark onboarding complete. Also stamp placement_failure_at if
  // we hit the warning / catch path so the student dashboard knows
  // to render the matching banner. The flag self-clears via the
  // dashboard's "user has any active cohort/tutor row" check.
  await supa
    .from("users")
    .update({
      onboarding_completed_at: new Date().toISOString(),
      ...(placementFailed ? { placement_failure_at: new Date().toISOString() } : {}),
    })
    .eq("id", studentUuid);

  // Admin alert — best-effort, never blocks onboarding response.
  if (placementFailed) {
    notifyAdminOfPlacementFailure({
      studentUuid,
      tier: sub.tier ?? sub.planId,
      reason: placementFailureReason ?? "Unknown",
    }).catch((err) => console.error("[onboarding/submit] admin alert failed:", err));
  }

  return NextResponse.json({
    ok: true,
    tier: sub.tier,
    placement: placementSummary,
    placementFailed,
  });
}

/** Fire an email to ADMIN_NOTIFICATION_EMAIL when a student lands
 *  on the dashboard without a cohort/tutor. Best-effort — failures
 *  here are logged but don't block the onboarding response.
 *  Includes the student name + email + tier + failure reason. */
async function notifyAdminOfPlacementFailure(args: {
  studentUuid: string;
  tier: string;
  reason: string;
}): Promise<void> {
  const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL;
  if (!adminEmail) return;

  const supa = createAdminClient();
  const { data: student } = await supa
    .from("users")
    .select("first_name, last_name, email")
    .eq("id", args.studentUuid)
    .maybeSingle();
  const name =
    [student?.first_name, student?.last_name].filter(Boolean).join(" ").trim() ||
    student?.email ||
    args.studentUuid;

  // the name comes from the sign-up form, so it is escaped before it goes into the email's HTML
  const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const safeName = esc(name);
  const safeEmail = esc(student?.email ?? "no email");
  const safeReason = esc(String(args.reason));
  const safeTier = esc(String(args.tier));

  const { resend, FROM } = await import("@/lib/integrations/resend/client");
  await resend.emails.send({
    from: FROM,
    to: adminEmail,
    subject: `[Karman] Placement failed for ${name} (${args.tier})`,
    html: `
      <div style="font-family: Inter, sans-serif; max-width: 560px; margin: auto; padding: 24px; color: #0f172a;">
        <h2 style="margin:0 0 12px 0;">Onboarding placement needs admin attention</h2>
        <p style="color:#334155;">
          <strong>${safeName}</strong> (${safeEmail}) just finished onboarding on the
          <strong>${safeTier}</strong> tier, but auto-placement failed:
        </p>
        <pre style="background:#f1f5f9; padding:12px; border-radius:8px; font-size:12px; color:#1e293b; white-space:pre-wrap;">${safeReason}</pre>
        <p style="color:#334155;">
          Next step: open <a href="https://karmanprep.com/admin/users">/admin/users</a>, find this
          student, and either
          ${args.tier === "private" || args.tier === "elite" ? "create a tutor_assignments row" : "add them to a cohort from /admin/cohorts"}.
          Once placed, the &ldquo;we&rsquo;re matching you&rdquo; banner on their dashboard goes
          away automatically.
        </p>
        <p style="color:#94a3b8; font-size:11px; margin-top:24px;">
          This alert fires from /api/onboarding/submit when placement throws or returns no match.
        </p>
      </div>
    `,
  });
}
