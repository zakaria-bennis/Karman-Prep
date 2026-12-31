import "server-only";
/*
 * Who is told of what became of a plan, beyond the payment itself (billing.ts): the payer and the student when a
 * bank dispute pauses it, the student and their tutor when it was refunded, the payer when it was canceled, and a
 * school's admins when its card fails. Each email is behind its switch. None of them throws.
 */
import type Stripe from "stripe";
import { money, type Buyer } from "@/lib/billing/alert-text";
import { parentPayer } from "@/lib/checkout/parent-pay";
import { PRO_PLAN } from "@/lib/marketing/offer";
import { settingsHref } from "@/lib/portal/settings-rules";
import { appUrl } from "@/lib/reserve/notify";
import { untypedAdmin } from "@/lib/school/db";
import { day, ifOn, name, userBy } from "./money-kit";
import {
  planBack,
  planCanceled,
  planClosed,
  planPaused,
  schoolCardFailed,
  studentRefunded,
} from "./plan-news";

import { post } from "./post";
import { people, rows } from "./runs/kit";

const portal = () => `${appUrl()}/dashboard/student`;
/** "The March cohort" is "Cohort" beside a name: "Maya's Cohort". */
const called = (what: string) => (/cohort/i.test(what) ? "Cohort" : what);

/** Pro was set to end by whoever pays for it. `endsAt`: seconds. */
export const canceledTold = (
  sub: { id: string; customer: string | null; canceledAt: number },
  clerkId: string,
  endsAt: number
) =>
  ifOn(["student/plan-canceled", "parent/plan-canceled"], async (on) => {
    const who = await userBy(clerkId);
    if (!who) return;
    const payer = await parentPayer(
      { id: who.id, clerkId, email: who.email },
      { customerId: sub.customer, subscriptionId: sub.id },
      appUrl()
    );
    const id = payer ? "parent/plan-canceled" : "student/plan-canceled";
    if (!on.has(id)) return;
    await post({
      id,
      about: `sub:${sub.id}:${sub.canceledAt}`,
      userId: payer ? null : who.id,
      to: payer?.email ?? who.email,
      mail: planCanceled({
        student: payer ? name(who.first_name) : null,
        plan: PRO_PLAN.name,
        day: day(endsAt),
        url: payer?.manageUrl ?? `${appUrl()}${settingsHref("plan")}`,
      }),
    });
  });

/** A dispute paused what a payment bought, or was settled and gave it back. The payer and the student. */
export const disputeTold = (p: {
  dispute: string;
  back: boolean;
  what: string;
  cents: number;
  clerkId: string | null;
  payer: Buyer;
}) =>
  ifOn(
    p.back
      ? ["student/plan-back", "parent/plan-back"]
      : ["student/plan-paused", "parent/plan-paused"],
    async (on) => {
      const who = p.clerkId ? await userBy(p.clerkId) : null;
      const what = called(p.what);
      const mail = (student: string | null, url: string) =>
        p.back
          ? planBack({ student, what, url })
          : planPaused({ student, what, amount: money(p.cents), url });
      const about = `dispute:${p.dispute}`;
      const mine = p.back ? ("student/plan-back" as const) : ("student/plan-paused" as const);
      const theirs = p.back ? ("parent/plan-back" as const) : ("parent/plan-paused" as const);
      if (who && on.has(mine))
        await post({
          id: mine,
          about,
          userId: who.id,
          to: who.email,
          mail: mail(null, portal()),
        });
      const same = p.payer.email?.toLowerCase() === who?.email?.toLowerCase();
      if (p.payer.email && !same && on.has(theirs))
        await post({
          id: theirs,
          about,
          userId: null,
          to: p.payer.email,
          mail: mail(name(who?.first_name), `${appUrl()}/dashboard/parent?page=account`),
        });
    }
  );

/** A refund took a Cohort or a package back. The student hears it when someone else paid (the payer has an
 *  email of their own), the tutor always. */
export const refundTold = (p: {
  charge: string;
  what: string;
  cohort: boolean;
  clerkId: string;
  payer: Buyer;
}) =>
  ifOn(["student/plan-closed", "tutor/student-refunded"], async (on) => {
    const who = await userBy(p.clerkId);
    if (!who) return;
    const what = called(p.what);
    const about = `charge:${p.charge}`;
    const paidAlone = p.payer.email?.toLowerCase() === who.email?.toLowerCase();
    if (!paidAlone && on.has("student/plan-closed"))
      await post({
        id: "student/plan-closed",
        about,
        userId: who.id,
        to: who.email,
        mail: planClosed({ first: who.first_name, what, url: portal() }),
      });
    if (!on.has("tutor/student-refunded")) return;
    const tutorId = await (p.cohort ? classTutor(who.id) : ownTutor(who.id));
    const tutor = tutorId ? (await people(untypedAdmin(), [tutorId])).get(tutorId) : undefined;
    if (tutor)
      await post({
        id: "tutor/student-refunded",
        // one refund can be of two students this tutor teaches
        about: `${about}:${who.id}`,
        userId: tutor.id,
        to: tutor.email,
        mail: studentRefunded({
          student: name(who.first_name),
          what,
          chat: p.cohort,
          url: `${appUrl()}/tutor`,
        }),
      });
  });

async function classTutor(studentId: string): Promise<string | null> {
  const [seat] = await rows<{ cohorts: { tutor_user_id: string | null } | null }>(
    untypedAdmin()
      .from("cohort_members")
      .select("cohorts(tutor_user_id)")
      .eq("user_id", studentId)
      .is("left_at", null)
      .order("joined_at", { ascending: false })
      .limit(1)
  );
  return seat?.cohorts?.tutor_user_id ?? null;
}
async function ownTutor(studentId: string): Promise<string | null> {
  const [mine] = await rows<{ tutor_user_id: string }>(
    untypedAdmin()
      .from("tutor_assignments")
      .select("tutor_user_id")
      .eq("student_user_id", studentId)
      .is("ended_at", null)
      .limit(1)
  );
  return mine?.tutor_user_id ?? null;
}

/** A school's yearly payment failed: its admins are told. */
export const schoolDeclined = (invoice: Stripe.Invoice, school: { id: string; name: string }) =>
  ifOn(["tutor/school-card-failed"], async () => {
    const admins = await rows<{ user_id: string }>(
      untypedAdmin()
        .from("school_members")
        .select("user_id")
        .eq("school_id", school.id)
        .eq("role", "admin")
    );
    const who = await people(
      untypedAdmin(),
      admins.map((a) => a.user_id)
    );
    const retry = invoice.next_payment_attempt ? day(invoice.next_payment_attempt) : null;
    const mail = schoolCardFailed({
      school: school.name,
      amount: money(invoice.amount_due),
      retry,
      url: `${appUrl()}/school/billing`,
    });
    for (const p of who.values())
      await post({
        id: "tutor/school-card-failed",
        about: `invoice:${invoice.id}:${retry ? "retry" : "last"}`,
        userId: p.id,
        to: p.email,
        mail,
      });
  });
