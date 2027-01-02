/*
 * The page a student's link opens for a parent (founder, 2026-12-22): only the offer. What Pro includes,
 * the guarantee, then the trial and the price, and one button to Stripe. Not the student's score, and no
 * note from them. It works signed out, on a phone first. Back from Stripe (?paid=) it says the plan is on.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { JoinFrame } from "@/components/portal-kit/JoinFrame";
import { kit } from "@/components/portal-kit/kit";
import frame from "@/components/portal-kit/joinFrame.module.css";
import { SwitchAccount } from "@/components/parent/SwitchAccount";
import { proForParents, pricingData } from "@/components/site/deal/pricing-data";
import { ROUTES } from "@/components/site/routes";
import { safeAuth } from "@/lib/auth/dev-auth";
import {
  PLAN_ENDED,
  besideSeat,
  isCheckoutPayer,
  paidLine,
  paidPath,
  parentPaid,
  payStudent,
} from "@/lib/checkout/parent-pay";
import { givenProLine } from "@/lib/checkout/deposit-line";
import { heldPayer } from "@/lib/checkout/payer-here";
import { ONE_TRIAL } from "@/app/dashboard/student/_portal/trial/words";
import { PRO_PLAN, PRO_TERMS } from "@/lib/marketing/offer";
import { SITE } from "@/lib/marketing/site-copy";
import { PRO_CARD_LINE, PRO_REMEDY, PRO_WORDS } from "@/lib/pro-guarantee/words";
import { billingTermSchema } from "@/lib/integrations/stripe/schemas";
import { untypedAdmin } from "@/lib/school/db";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import PayOffer from "./PayOffer";
import PayDone from "./PayDone";

// The token is in the address: no referrer leaves this page, and it is never indexed.
export const metadata: Metadata = {
  title: "Pay for Pro",
  // to no other site. Not "no-referrer": a form pressed before the page's scripts came was then refused as if it
  // came from somewhere else (2027-01-01)
  referrer: "same-origin",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const CHECKOUT = /^cs_[A-Za-z0-9_]{10,200}$/;

/** Whether the signed-in account is connected to this student already. A failed read says no: asking again is safe. */
async function follows(userId: string, studentId: string): Promise<boolean> {
  const { clerkId } = await resolveEffectiveClerkId(userId);
  const { data } = await untypedAdmin()
    .from("parent_student_links")
    .select("parent:users!parent_student_links_parent_user_id_fkey!inner(clerk_id)")
    .eq("student_user_id", studentId)
    .eq("parent.clerk_id", clerkId)
    .maybeSingle();
  return !!data;
}

export default async function PayForStudentPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ paid?: string; k?: string; error?: string; term?: string }>;
}) {
  const [{ token }, { paid, k, error, term }] = await Promise.all([params, searchParams]);
  const student = await payStudent(token);
  if (!student)
    return (
      <JoinFrame title="This link doesn’t work">
        <p className={frame.meta}>Ask your student to send it again from their account.</p>
        <div className={frame.actions}>
          <Link className={kit.quiet} href="/dashboard/parent">
            Open the parent portal
          </Link>
          <Link className={kit.quiet} href={ROUTES.home}>
            {SITE["not found home"]}
          </Link>
        </div>
      </JoinFrame>
    );
  const name = student.firstName;

  if (paid && CHECKOUT.test(paid)) {
    if (error === "role")
      return (
        <JoinFrame title="Use a parent account">
          <p className={frame.meta}>
            This account is already a student or tutor account. A parent needs an account of their
            own to follow {name}.
          </p>
          <div className={frame.actions}>
            <SwitchAccount backTo={paidPath(token, paid, k)} className={kit.quiet} />
          </div>
        </JoinFrame>
      );
    const proof = { held: await heldPayer(), key: typeof k === "string" ? k : null };
    const [done, { userId }, payer] = await Promise.all([
      parentPaid(student, paid),
      safeAuth(),
      isCheckoutPayer(paid, proof).catch(() => false),
    ]);
    // Stripe sends a parent here only once they have finished, so an answer that does not come is never
    // read as "not paid": no second button to pay
    if (!done)
      return (
        <JoinFrame title="We couldn’t check the payment yet">
          <p className={frame.meta}>
            If it went through, Stripe has emailed your receipt and {name} has {PRO_PLAN.name}.
          </p>
          <div className={frame.actions}>
            <a className={kit.go} href={paidPath(token, paid, k)}>
              Check again
            </a>
          </div>
        </JoinFrame>
      );
    const money = payer && done.state === "paid" ? await paidLine(student, paid) : null;
    return (
      <PayDone
        token={token}
        paid={paid}
        proof={proof.key}
        payer={payer}
        name={name}
        signedIn={!!userId}
        connected={!!userId && (await follows(userId, student.id))}
        unpaid={done.state === "refused" && done.said !== "second-pro"}
        second={done.state === "refused" && done.said === "second-pro"}
        money={money}
        ended={money === PLAN_ENDED}
        note={
          payer && "trial" in done && done.trial === "charged"
            ? ONE_TRIAL.charged.replace(", {amount}", "")
            : null
        }
      />
    );
  }

  if (student.giver === "unread") throw new Error("Who gives the student Karman could not be read");
  // while their school's time runs, or an outside tutor's code gives them Pro, nothing is for sale (founder, 2026-12-31)
  if (student.giver)
    return (
      <JoinFrame title={`${name}’s ${student.giver} provides ${PRO_PLAN.name}`}>
        <p className={frame.meta}>
          No payment is required. For questions about this access, contact{" "}
          {student.giver === "school" ? "the school’s IT department" : `${name}’s tutor`}.
        </p>
        <div className={frame.actions}>
          <Link className={kit.quiet} href="/dashboard/parent">
            Open the parent portal
          </Link>
        </div>
      </JoinFrame>
    );

  if (!student.open)
    return (
      <JoinFrame title={`${name} already has a plan`}>
        <p className={frame.meta}>
          There&rsquo;s nothing to buy here. All of {PRO_PLAN.name} is open to them.
        </p>
        <p className={frame.meta}>
          If you pay for {PRO_PLAN.name}, the link in our email about it opens your card and how to
          cancel. A parent account with the email you paid with shows them too, under Account.
        </p>
        <div className={frame.actions}>
          <Link className={kit.quiet} href="/dashboard/parent">
            Open the parent portal
          </Link>
        </div>
      </JoinFrame>
    );

  const now = new Date();
  const [{ userId }, seat, given] = await Promise.all([
    safeAuth(),
    besideSeat(student),
    givenProLine(student.clerkId, student.firstName),
  ]);
  // the Pricing page's own Pro card, term by term, so the two never say it differently
  const card = pricingData(now).self.find((p) => p.id === PRO_PLAN.id)!;
  return (
    <PayOffer
      token={token}
      name={name}
      plan={PRO_PLAN.name}
      first={billingTermSchema.safeParse(term).data}
      includes={proForParents()}
      // a plan that ends the day the Cohort opens is over before its guarantee can be reached
      guarantee={
        seat
          ? null
          : {
              line: PRO_CARD_LINE,
              // who has none is said before paying, not only in the portal after it
              remedy: `${PRO_REMEDY} ${PRO_WORDS.parentPhase["no-target"]}`,
              href: `${ROUTES.guarantee}#pro`,
            }
      }
      seat={seat}
      given={given}
      terms={PRO_TERMS.map((t, i) => {
        const { label, price, unit, note, total, byMonth, more } = card.terms![i];
        return { term: t.term, label, price, unit, note, total, byMonth, more, due: t.price };
      })}
      connected={!!userId && (await follows(userId, student.id))}
      trialDays={student.trialDays}
      now={now.toISOString()}
      legal={[
        { href: ROUTES.terms, label: SITE["terms link"] },
        { href: ROUTES.privacy, label: SITE["privacy link"] },
      ]}
    />
  );
}
