// ============================================================
// /api/schedule/hours
//
// POST   opens a payment for extra tutoring hours and answers with what the Schedule tab needs to
//        place Stripe's own buttons and fields on the page, and the family's card on file if any.
// PATCH  changes how many hours that payment is for; answers with the new price.
// GET    ?intent=pi_...  says whether that payment went through, and for how many hours.
//
// Card details never touch this site: they are typed into Stripe's frames. The price is always
// worked out here.
// ============================================================

import { NextRequest, NextResponse } from "next/server";
import { safeAuth as auth } from "@/lib/auth/dev-auth";
import { hoursPaid, hoursSalesOpen, openHoursPayment, setHours } from "@/lib/schedule/hours";
import { hoursBodySchema, hoursChangeBodySchema } from "@/lib/schedule/hours-shared";
import { createAdminClient } from "@/lib/supabase/server";
import {
  holdsCohort,
  holdsPrivatePurchase,
  packageSaleEndsFor,
  paidInTime,
} from "@/lib/checkout/package-rules";
import { saleDatePassed } from "@/lib/checkout/sale-window";
import { CHECKOUT_NOTICES, HOURS_NEED_PRIVATE } from "@/lib/checkout/notices";
import { getPlan } from "@/lib/plans";

/** Said when a payment for hours cannot be opened (the Schedule sheet's own words). */
const CANNOT_OPEN = "The payment could not be opened.";

/** A payment for hours made after the SAT day began: the first sentence of the sheet's own "paid, not
 *  settled" line (SchedulePay.tsx). The words for what happens next wait for the founder. */
const PAID_LATE = "Your payment went through.";

const shut = () => NextResponse.json({ error: "Buying hours is not open yet." }, { status: 503 });

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hoursSalesOpen(process.env)) return shut();
  const parsed = hoursBodySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request body" }, { status: 400 });

  const { data: user } = await createAdminClient()
    .from("users")
    .select("email, role")
    .eq("clerk_id", userId)
    .maybeSingle();
  if (!user?.email) return NextResponse.json({ error: "User profile not found" }, { status: 404 });
  // hours go on a student's account, never a parent's (a parent buys a package for a connected
  // student: src/lib/checkout/for-student.ts)
  if (user.role === "parent")
    return NextResponse.json(
      { error: "Hours go on your student's account. Buy them from Account in the parent portal." },
      { status: 409 }
    );
  // a Cohort student cannot buy one-on-one hours (founder, 2026-12-02)
  if (await holdsCohort(userId).catch(() => true))
    return NextResponse.json({ error: CHECKOUT_NOTICES["cohort-hours"] }, { status: 409 });
  // extra hours come only with Private, and only while its SAT date is ahead: the sale ends at
  // midnight Central as the SAT day starts (founder, 2026-12-08). A payment for hours cannot be made
  // to expire, so recording it checks the same moment again (hours.ts).
  const now = new Date();
  const sale = await Promise.all([
    getPlan(userId),
    packageSaleEndsFor(userId),
    holdsPrivatePurchase(userId),
  ]).catch(() => null);
  // the sheet's own words when a payment cannot be opened (SchedulePay.tsx)
  if (!sale) return NextResponse.json({ error: CANNOT_OPEN }, { status: 502 });
  const [plan, ends, bought] = sale;
  const onPrivate = plan.planIds.some((id) => id === "private-10" || id === "private-20");
  // a student who bought Private and whose SAT date has passed is told to set the next one; with no
  // Private bought at all, that extra hours come with it (W3)
  if (!onPrivate && !(bought && saleDatePassed(ends, now)))
    return NextResponse.json({ error: HOURS_NEED_PRIVATE }, { status: 403 });
  if (!onPrivate || !paidInTime(ends, now))
    // "has passed" is said only once it is true: on the SAT day itself the sale is over but the date
    // is not, so the plain words for a payment that cannot be opened stand in
    return NextResponse.json(
      { error: saleDatePassed(ends, now) ? CHECKOUT_NOTICES["sat-date"] : CANNOT_OPEN },
      { status: 409 }
    );

  try {
    const { intent, card } = await openHoursPayment({
      clerkId: userId,
      email: user.email,
      hours: parsed.data.hours,
    });
    return NextResponse.json({
      clientSecret: intent.client_secret,
      intentId: intent.id,
      amountCents: intent.amount,
      card,
      publishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "",
    });
  } catch (error) {
    console.error("[api/schedule/hours] could not open a payment:", error);
    return NextResponse.json({ error: CANNOT_OPEN }, { status: 502 });
  }
}

export async function PATCH(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hoursSalesOpen(process.env)) return shut();
  const parsed = hoursChangeBodySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  try {
    const amountCents = await setHours(parsed.data.intentId, userId, parsed.data.hours);
    if (amountCents === null)
      return NextResponse.json({ error: "That payment cannot be changed." }, { status: 409 });
    return NextResponse.json({ amountCents });
  } catch (error) {
    console.error("[api/schedule/hours] could not change a payment:", error);
    return NextResponse.json({ error: "The amount could not be changed." }, { status: 502 });
  }
}

export async function GET(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const intentId = req.nextUrl.searchParams.get("intent") ?? "";
  if (!/^pi_[A-Za-z0-9]+$/.test(intentId))
    return NextResponse.json({ error: "Invalid payment" }, { status: 400 });
  try {
    const paid = await hoursPaid(intentId, userId);
    if (paid && "pending" in paid) return NextResponse.json({ paid: false, pending: true });
    // said on the sheet instead of the celebration: refused (a Cohort seat), or paid after the SAT
    // day began, when the hours wait for the next SAT date: the payment is confirmed in the sheet's
    // own words, and nothing says the hours were added
    if (paid && "refused" in paid)
      return NextResponse.json({ paid: false, said: CHECKOUT_NOTICES[paid.refused] });
    if (paid && "late" in paid)
      return NextResponse.json({ paid: false, late: true, said: PAID_LATE });
    return NextResponse.json(paid ? { paid: true, hours: paid.hours } : { paid: false });
  } catch (error) {
    console.error("[api/schedule/hours] could not read a payment:", error);
    return NextResponse.json({ error: "The payment could not be read." }, { status: 502 });
  }
}
