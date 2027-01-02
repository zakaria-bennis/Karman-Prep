// ============================================================
// startCheckout: one Stripe Checkout Session for one plan, for a
// signed-in user. Pro and the private packages are then paid on
// our own page (/checkout/pay); the tutor plan and a cohort seat on Stripe's. Used by POST /api/stripe/checkout (the billing page)
// and by GET /checkout/start (the pricing page's plan buttons, which
// go straight to checkout; founder, 2026-11-08). Server only.
//
// Who is buying is checked before Stripe opens, so nobody pays for
// something their account cannot hold: the tutor plan is for a tutor's
// own account, and a parent's account never holds a student's plan.
// ============================================================

import { currentUser } from "@clerk/nextjs/server";
import { after } from "next/server";
import {
  createCheckoutSession,
  createPlanPaySession,
  findCustomer,
  getCheckoutPrice,
  getOrCreateCustomer,
} from "./client";
import { findStripePrice, isSubscriptionPlan } from "./prices";
import { createCheckoutBodySchema } from "./schemas";
import { isPayer } from "@/lib/billing-portal/stripe";
import { openCheckout } from "@/lib/checkout/one-checkout";
import { isPackage, planPayPath, planPayReturnUrl } from "@/lib/checkout/plan-pay";
import { createAdminClient } from "@/lib/supabase/server";
import { trackServer } from "@/lib/analytics/server";
import { settingsHref } from "@/lib/portal/settings-rules";
import {
  TUTOR_WELCOME_FROM_STRIPE,
  TUTOR_WELCOME_PATH,
  tutorPlanRefusal,
  tutorPlanRefused,
} from "@/lib/tutor-affiliate/buyer";
import { STAFF_ROLES } from "@/lib/checkout/staff-roles";
import { connectedStudents, pickStudent } from "@/lib/checkout/for-student";
import {
  boughtCohort,
  endsOnPaymentLine,
  holdsCohort,
  packageSaleEndsFor,
} from "@/lib/checkout/package-rules";
import { getPlan } from "@/lib/plans";
import { offersPro } from "@/lib/portal/locks";
import {
  firstClassExpiry,
  packageSaleEnds,
  pageExpiry,
  saleDatePassed,
} from "@/lib/checkout/sale-window";
import { seatOpensLine } from "@/lib/checkout/deposit-line";
import { classStartDay, firstSessionOf } from "@/lib/plans/cohort-deposits";
import { NO_GUARANTEE_LATE } from "@/lib/guarantee/claim-words";
import { cohortEnded } from "@/lib/checkout/cohort-ended";
import { payPath, payToken } from "@/lib/checkout/pay-link";
import { closeOpenSeats } from "@/lib/checkout/cohort-twice";
import { centralDay, testDateOpen } from "@/lib/dates/test-day";
import { ownHoursFirst } from "@/lib/reserve/hours-first";
import { allPrograms, notRunning } from "@/lib/reserve/programs";
import { CHECKOUT_NOTICES, withNotice, type CheckoutNotice } from "@/lib/checkout/notices";
import type { UntypedAdmin } from "@/lib/school/db";
import { PRO_PLAN, PRO_TRIAL, TUTOR_TRIAL } from "@/lib/marketing/offer";

type CohortRow = {
  status: string | null;
  sat_date: string | null;
  ended_at: string | null;
  archived_at: string | null;
};

/** A Cohort seat that can no longer be bought (founder, 2026-12-08, W2). The seat is always the
 *  buyer's own (cohort_members.user_id), so the buyer is the student: back to their Plan screen, which
 *  shows his sentence and a "Book a call" link. Without this redirect /checkout/start would send them to
 *  Billing, which forwards a student to the same screen saying nothing. */
const cohortEndedRefusal = () => refuse("cohort-ended", studentBack);

const studentBack = "/dashboard/student?page=account&folder=plan";
const parentBack = "/dashboard/parent?page=account";
/** Not sold: the buyer goes back to a page that says why. */
const refuse = (said: CheckoutNotice, back: string) => ({
  ok: false as const,
  status: 409,
  error: CHECKOUT_NOTICES[said],
  redirect: withNotice(back, said),
});

/** Subscription statuses that still hold a plan. A second renewing plan
 *  would bill twice, so those users change plan in the Stripe portal. */
const LIVE_STATUSES = new Set(["active", "trialing", "past_due", "paused", "incomplete"]);

/** `url`: Stripe's page, or a path on this site (the plan payment page). `redirect`: the page (a path
 *  on this site) that answers a refusal better than Billing does. GET /checkout/start sends the
 *  visitor there. */
export type StartCheckoutResult =
  | { ok: true; url: string }
  | { ok: false; status: number; error: string; issues?: unknown; redirect?: string };

/** The signed-in user's email: Clerk first, then the users table (the dev sign-in bypass has no Clerk session). */
async function emailFor(userId: string): Promise<string | null> {
  try {
    const clerkUser = await currentUser();
    const email =
      clerkUser?.primaryEmailAddress?.emailAddress ?? clerkUser?.emailAddresses[0]?.emailAddress;
    if (email) return email;
  } catch {
    // No Clerk session in this request (dev bypass); fall through to the database.
  }
  const { data } = await createAdminClient()
    .from("users")
    .select("email")
    .eq("clerk_id", userId)
    .maybeSingle();
  return data?.email ?? null;
}

/** The account's full name for the Stripe customer (and so the receipt), when it has one. */
const nameOf = (me: { first_name?: string | null; last_name?: string | null } | null) =>
  [me?.first_name, me?.last_name]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(" ") || null;

/** Where leaving a checkout without paying lands: back where the plan was picked. A tutor's own
 *  billing page or the For tutors page for the tutor plan, the package picker for a private package,
 *  a student's Plan and billing in the portal, and the Pricing page for everyone else. */
/** The account has no email to give Stripe: our side failed, not a refusal (checkout/start). */
export const NO_EMAIL = "No email address found";

export function cancelPath(planId: string, role: string | null): string {
  if (planId === "tutor-affiliate")
    return role === "affiliate_tutor" ? "/tutor/billing" : "/for-tutors";
  if (isPackage(planId))
    return role === "parent"
      ? "/dashboard/parent?page=account"
      : `/private-tutoring/start?plan=${planId}`;
  return role === "student" ? settingsHref("plan") : "/pricing";
}

/**
 * Validates `input` ({ plan, term?, cohortId? }) with Zod and opens Stripe Checkout for that
 * plan. Cohort seats are sold only to a student Karman already added to that cohort after the
 * call; someone with a live renewing plan is sent to Manage plan instead of paying twice. The tutor
 * plan is refused for an account that is a parent's or holds a student plan (it would pay and then
 * be refused), and a parent buying Pro is sent to the parent portal, where a student is
 * added. A parent buys a private package FOR a connected student: the hours land on the student's
 * account and the parent pays (for-student.ts).
 */
export async function startCheckout(userId: string, input: unknown): Promise<StartCheckoutResult> {
  const parsed = createCheckoutBodySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, status: 400, error: "Invalid request body", issues: parsed.error.issues };
  }
  const spec = findStripePrice(parsed.data.plan, parsed.data.term);
  if (!spec) return { ok: false, status: 400, error: "That plan is not sold here" };

  // Speed (2026-11-23): the lookups that do not depend on each other run side by side, and the
  // Stripe price is fetched (and checked) while they run; createCheckoutSession reuses it.
  getCheckoutPrice(spec).catch(() => null);
  // Stripe's customer search is its slowest call; start it now and use it only if no plan row
  // already names the customer.
  const customerSearch = findCustomer(userId);
  customerSearch.catch(() => null);
  const supabase = createAdminClient();
  const subsQuery = supabase
    .from("subscriptions")
    .select("stripe_customer_id, status, plan_id")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  // Who is buying. A brand-new account may have no record yet (role null).
  const meQuery = supabase
    .from("users")
    .select("id, role, first_name, last_name")
    .eq("clerk_id", userId)
    .maybeSingle();
  const [email, { data: subs, error: subsError }, { data: me }] = await Promise.all([
    emailFor(userId),
    subsQuery,
    meQuery,
  ]);
  if (!email) return { ok: false, status: 400, error: NO_EMAIL };
  const role: string | null = me?.role ?? null;
  const forTutors = spec.planId === "tutor-affiliate";

  // nor would one on a tutor's or a teacher's: their portal shows none
  if (role && STAFF_ROLES.has(role) && !forTutors) return refuse("staff-plan", "/billing");

  // Families join a call before any cohort seat. Karman adds the student to a
  // cohort after the call; only then can that seat be paid here.
  // The seat's payment page expires as its SAT day starts in Central, like a package's (sale-window.ts).
  let seatExpiresAt: number | undefined;
  /** The class in offer.ts, whose dates its installments follow. */
  let programId: string | undefined;
  /** Its first class day, for the words on when the seat opens. */
  let startDay: string | null = null;
  /** Its first class has begun: no guarantee, and the page says so. */
  let begun = false;
  if (spec.planId === "cohort") {
    const { data: seat, error: seatError } =
      me && parsed.data.cohortId
        ? await supabase
            .from("cohort_members")
            .select(
              "cohort_id, joined_at, cohort:cohorts!cohort_members_cohort_id_fkey (status, sat_date, ended_at, archived_at)"
            )
            .eq("cohort_id", parsed.data.cohortId)
            .eq("user_id", me.id)
            .is("left_at", null)
            .maybeSingle()
        : { data: null, error: null };
    // a read that failed is not "no seat": a family already placed would be told to apply first
    if (seatError) throw new Error(`Cohort seat could not be read: ${seatError.message}`);
    if (!seat) {
      return {
        ok: false,
        status: 403,
        error:
          "Cohort seats are held after a call with Karman. Apply on the program page, and we'll send the payment link.",
      };
    }
    // a class that has finished, or whose SAT day has started in Central, is not paid for
    // (founder, 2026-12-08)
    const cohort = (seat as { cohort?: CohortRow | CohortRow[] | null }).cohort;
    const c = Array.isArray(cohort) ? cohort[0] : cohort;
    if (!c || cohortEnded(c, centralDay()) || (c.sat_date && !testDateOpen(c.sat_date)))
      return cohortEndedRefusal();
    // inside Stripe's shortest expiry (30 minutes) before the SAT day the page is not opened at all
    const page = pageExpiry(packageSaleEnds(c.sat_date), new Date());
    if (!page.open) return cohortEndedRefusal();
    // the class stays the student's after it is paid for, so the same link opens again: one seat is
    // enough, however it was bought (here, or reserved on the site)
    if (await boughtCohort(userId)) return refuse("cohort-bought", studentBack);
    // Private hours come first (package-rules.ts). Reserve is the page that says so, with the hours left;
    // hours that cannot be read throw, and no payment opens
    const first = await ownHoursFirst(userId);
    if (first) return { ok: false, status: 409, error: first.line, redirect: "/reserve" };
    seatExpiresAt = page.expiresAt;
    // unread, no page opens: nobody pays without being told
    const firstClass = await firstSessionOf(seat.cohort_id);
    begun = !!firstClass && Date.parse(firstClass) <= Date.now();
    if (firstClass && !begun)
      seatExpiresAt = firstClassExpiry(new Date(firstClass), new Date()) ?? seatExpiresAt;
    programId = allPrograms().find((p) => p.satDate === c.sat_date)?.id;
    // no deposit for a class that will not run (founder, 2026-12-27)
    if (notRunning(programId)) return refuse("cohort-not-running", studentBack);
    startDay = await classStartDay(programId ?? null, {
      id: seat.cohort_id,
      satDate: c.sat_date,
      joinedAt: seat.joined_at,
    });
  }

  if (subsError) throw subsError;

  const refused = forTutors ? await tutorPlanRefused(userId, role) : null;
  if (refused)
    return {
      ok: false,
      status: 403,
      error: tutorPlanRefusal(refused),
      redirect: TUTOR_WELCOME_PATH,
    };
  // A plan bought on a parent's account would reach no student.
  if (role === "parent" && isSubscriptionPlan(spec.planId) && !forTutors) {
    const linked = await connectedStudents(supabase as unknown as UntypedAdmin, me!.id);
    // the length picked goes along: to the page where they pay for their one student, or to each "Get Pro"
    const only = linked.length === 1 ? payToken(linked[0].id, process.env.CRON_SECRET) : null;
    const back = `${parentBack}&term=${spec.term}`;
    return linked.length
      ? only
        ? { ...refuse("pro-parent", back), redirect: `${payPath(only)}?term=${spec.term}` }
        : refuse("pro-parent", back)
      : {
          ok: false,
          status: 409,
          error: "A student plan belongs to a student account. Connect your student first.",
          // the page that connects one says so (LinkFirst.tsx)
          redirect: `/dashboard/parent?buy=${PRO_PLAN.id}`,
        };
  }

  // A private package bought by a parent is for a connected student (founder, 2026-12-02): the hours
  // land on the student's account, never the parent's (a parent once paid $1,495 onto their own
  // account and saw nothing, 2026-12-01). With two or more the parent picks; with none, connects one.
  // A Cohort seat cannot hold Private hours (founder, 2026-12-02): a parent is offered only their
  // other students, and a Cohort student is refused.
  // an admin (looking at a family's portal, say) would buy a package onto their own account
  if (role === "admin" && isPackage(spec.planId)) return refuse("admin-view", parentBack);
  let student = userId;
  if (role === "parent" && isPackage(spec.planId)) {
    const linked = await connectedStudents(supabase as unknown as UntypedAdmin, me!.id);
    const cohort = new Set<string>();
    for (const s of linked) if (await holdsCohort(s.clerkId)) cohort.add(s.id);
    const asked = parsed.data.forStudent;
    if ((asked && cohort.has(asked)) || (linked.length > 0 && cohort.size === linked.length))
      return refuse("cohort-hours", parentBack);
    const pick = pickStudent(
      linked.filter((s) => !cohort.has(s.id)),
      spec.planId,
      asked,
      linked.length
    );
    if (!pick.ok) return { ok: false, status: 409, error: pick.error, redirect: pick.redirect };
    student = pick.clerkId;
  } else if (isPackage(spec.planId) && (await holdsCohort(userId))) {
    return refuse("cohort-hours", studentBack);
  }
  // a package is sold until midnight Central as the SAT day starts, and its payment page expires
  // then; inside Stripe's shortest expiry (30 minutes) it is not opened at all (sale-window.ts)
  const now = new Date();
  const ends = isPackage(spec.planId) ? await packageSaleEndsFor(student) : null;
  const sale = isPackage(spec.planId)
    ? pageExpiry(ends, now)
    : { open: true as const, expiresAt: undefined };
  if (!sale.open) {
    const back = student === userId ? studentBack : parentBack;
    // "has passed" only once it has: on the SAT day itself, and in the half hour before, the buyer
    // goes back with no line, to a plan screen that offers nothing then
    if (!saleDatePassed(ends, now))
      return { ok: false, status: 409, error: "That plan is not sold here", redirect: back };
    return student === userId
      ? refuse("sat-date", studentBack)
      : refuse("sat-date-parent", parentBack);
  }

  if (isSubscriptionPlan(spec.planId) && subs?.some((s) => LIVE_STATUSES.has(s.status))) {
    // Pro asked for by someone who has it: the plan screen, which says so
    const same = subs.some((s) => LIVE_STATUSES.has(s.status) && s.plan_id === spec.planId);
    if (spec.planId === PRO_PLAN.id && same) {
      // paid by a parent: theirs to change, as the plan screen says
      const at = subs.find((s) => LIVE_STATUSES.has(s.status) && s.plan_id === spec.planId)!;
      const theirs = await isPayer(at.stripe_customer_id, { clerkId: userId, email }).then(
        (mine) => !mine,
        () => false
      );
      return refuse(theirs ? "parent-pays" : "own-pro", studentBack);
    }
    return {
      ok: false,
      status: 409,
      error: "You already have a plan. Change it with Manage plan on the billing page.",
      ...(forTutors && role === "affiliate_tutor" ? { redirect: "/tutor/billing" } : {}),
    };
  }

  // Pro already comes with the Cohort, Private and a gift of Pro (as in checkout/parent-pay.ts). Read
  // from what was paid or given, never the testing switch's pick
  if (
    spec.planId === PRO_PLAN.id &&
    !offersPro((await getPlan(userId, undefined, undefined, {})).planId)
  )
    return refuse("has-pro", studentBack);

  // the customer an earlier plan was billed to, when it is this account's own: one a parent paid for
  // (checkout/parent-pay.ts) is the parent's customer, and their card is never offered to the student
  const billed = subs?.find((s) => s.stripe_customer_id)?.stripe_customer_id ?? null;
  const own = billed ? await isPayer(billed, { clerkId: userId, email }).catch(() => false) : false;
  const customerId =
    billed && own
      ? billed
      : (await getOrCreateCustomer(userId, email, customerSearch, nameOf(me))).id;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const plan = spec.planId;
  const term = parsed.data.term;
  // A student's renewing plan is paid on our own page, like a cohort seat (founder, 2026-11-26), not
  // on Stripe's, and so is a private package bought without a call (founder, 2026-11-28). The
  // address is a path on this site.
  // free days once, on an account's first plan: one that held a plan before pays
  // today; a tutor's own free days are for a first tutor plan, whatever they held as a student
  const trialDays =
    plan === PRO_PLAN.id && !subs?.length
      ? PRO_TRIAL.days
      : forTutors && !subs?.some((s) => s.plan_id === plan)
        ? TUTOR_TRIAL.days
        : 0;
  // a plan or a package already open in another tab is paid there or here, never twice (one-checkout.ts)
  const already =
    isSubscriptionPlan(plan) || isPackage(plan)
      ? await openCheckout({ customerId, userId: student, spec, trialDays })
      : null;
  if ((isSubscriptionPlan(plan) && !forTutors) || isPackage(plan)) {
    if (already) return { ok: true, url: planPayPath(already.id) };
    const own = await createPlanPaySession({
      customerId,
      spec,
      userId: student,
      ...(student !== userId ? { buyerId: userId } : {}),
      receiptEmail: email,
      returnUrl: planPayReturnUrl(appUrl),
      ...(sale.expiresAt ? { expiresAt: sale.expiresAt } : {}),
      ...(trialDays ? { trialDays } : {}),
    });
    after(() => trackServer("checkout_started", userId, { plan, term }));
    return { ok: true, url: planPayPath(own.id) };
  }
  if (already?.url) return { ok: true, url: already.url };
  // one seat, one page to pay on (checkout/cohort-twice.ts)
  if (plan === "cohort" && (await closeOpenSeats(customerId, userId)))
    return refuse("seat-on-its-way", studentBack);
  // a Cohort seat ends a Pro plan the student pays for: said before they pay. A failed
  // read says nothing rather than stop the payment (the plan still ends once it is paid). A seat that
  // opens later says the day instead, and that the plan stays on until then
  const later =
    plan === "cohort"
      ? await seatOpensLine({
          full: parsed.data.payment !== "installments",
          startDay,
          student,
        })
      : null;
  const planEnds = later ?? (await endsOnPaymentLine(student, plan).catch(() => null));
  const session = await createCheckoutSession({
    customerId,
    spec,
    userId,
    notice: [begun ? NO_GUARANTEE_LATE.before : null, planEnds].filter(Boolean).join(" ") || null,
    cohortId: parsed.data.cohortId,
    ...(programId ? { programId } : {}),
    payment: parsed.data.payment,
    ...(seatExpiresAt ? { expiresAt: seatExpiresAt } : {}),
    ...(trialDays ? { trialDays } : {}),
    // A tutor lands on the page that makes the account a tutor's (its code, then the portal);
    // students go to their dashboard.
    successUrl: `${appUrl}${forTutors ? TUTOR_WELCOME_FROM_STRIPE : "/dashboard/student?welcome=1"}`,
    cancelUrl: `${appUrl}${cancelPath(spec.planId, role)}`,
  });
  if (!session.url) return { ok: false, status: 500, error: "Stripe returned no checkout link" };
  // Written after the redirect is sent, so the family does not wait on it.
  after(() => trackServer("checkout_started", userId, { plan, term }));
  return { ok: true, url: session.url };
}
