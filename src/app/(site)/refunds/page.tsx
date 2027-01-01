import { PRO_REMEDY } from "@/lib/pro-guarantee/words";
import {
  CANCEL_COHORT,
  CANCEL_EARLIER,
  CANCEL_PRIVATE,
  HOW_TO_CANCEL,
} from "@/lib/plans/cancel-words";
import SitePage from "@/components/site/SitePage";
import LegalFrame, { type LegalPart } from "@/components/site/company/LegalFrame";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import {
  DEPOSIT_OPENS,
  FULL_OPENS,
  CONTACT,
  formatPrice as $,
  GUARANTEE as G,
  MARCH_PROGRAM as MP,
  PLAN_RENEWAL,
  GIVEN_PRO,
  PRIVATE_PACKAGES,
  PRO_PLAN,
  PRO_TRIAL,
  TUTOR_AFFILIATE_PLAN as TA,
  TUTOR_TRIAL,
} from "@/lib/marketing/offer";

export const metadata = pageMeta(
  ROUTES.refunds,
  "Refund Policy | Karman Prep",
  `Refunds and cancellation at Karman Prep: ${PRO_PLAN.name}, the ${$(MP.price)} cohort and its deposit, private tutoring, school licenses and tutor affiliates.`
);

const [P10, P20] = PRIVATE_PACKAGES;
const bonus = G.private.packages;
/** Half a package price, with cents: "$747.50". */
const halfOf = (price: number) =>
  `$${(price / 2).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

/** The day these words last changed. Change it with them. */
const UPDATED = "January 1, 2027";

/** The parts of the page, for the contents card (each is a section's heading below). */
const CONTENTS: LegalPart[] = [
  { id: "plans", title: `1. ${PRO_PLAN.name}` },
  { id: "cohort", title: `2. The ${MP.planName}` },
  { id: "private", title: "3. Private tutoring" },
  { id: "schools", title: "4. School licenses" },
  { id: "tutor-plan", title: `5. ${TA.name}` },
  { id: "earlier", title: "6. Previously purchased plans" },
];

export default function RefundsPage() {
  return (
    <SitePage kind="lit" next="refunds" className={`${litFonts} rl-legal`}>
      <LegalFrame
        title="Refund and cancellation information"
        intro={
          <>
            <p>Updated {UPDATED}.</p>
            <p>
              For billing questions, write to{" "}
              <a href={`mailto:${CONTACT.billing}`}>{CONTACT.billing}</a>. Your purchase-time terms
              remain in effect.
            </p>
          </>
        }
        contents={CONTENTS}
      >
        <section id="plans">
          <h2>{CONTENTS[0].title}</h2>
          <p>
            {PRO_PLAN.name} is {$(PRO_PLAN.monthly)} a month, {$(PRO_PLAN.threeMonths)} every 3
            months, or {$(PRO_PLAN.year)} for 12 months. The monthly and 3-month plans renew until
            cancelled. {PLAN_RENEWAL} The 12-month plan is one payment for twelve months and does
            not renew. The time you have already paid for is not refunded. Your first{" "}
            {PRO_PLAN.name} plan starts with a {PRO_TRIAL.days}-day free trial. Cancel before it
            ends and you pay nothing. Each card or payment account gets one free {PRO_PLAN.name}{" "}
            trial. If yours already had one, your first payment is taken on the first day.
          </p>
          <p>
            {PRO_PLAN.name} carries a score guarantee. {PRO_REMEDY}{" "}
            <a href={`${ROUTES.guarantee}#pro`}>What your student does for it</a>. {GIVEN_PRO.name}{" "}
            that a school or a tutor&apos;s code gives a student has no guarantee.
          </p>
        </section>

        <section id="cohort">
          <h2>{CONTENTS[1].title}</h2>
          <p>
            The cohort is {$(MP.price)}, paid in full or with a {$(MP.depositAmount)} deposit and{" "}
            {MP.installments.count} payments of {$(MP.installments.amount)}. The deposit is part of
            the {$(MP.price)}, not extra.
          </p>
          <p>
            {CANCEL_COHORT} {HOW_TO_CANCEL}
          </p>
          <p>
            A seat paid in full opens everything in {PRO_PLAN.name} {FULL_OPENS.before}, and a seat
            held with the deposit opens it {DEPOSIT_OPENS.before}. If that day has already passed
            when you pay, it opens right away. A {PRO_PLAN.name} plan the student already has stays
            on until the seat opens, billed as usual, then ends. The time left on it is not
            refunded.
          </p>
          <p>
            After classes start, the guarantee decides any refund: half or all of the price back, or
            the next cohort free, depending on the SAT score. You choose.
          </p>
          <a href={ROUTES.guarantee}>Read the guarantee in full</a>
        </section>

        <section id="private">
          <h2>{CONTENTS[2].title}</h2>
          <p>
            {P10.name} ({P10.hours} hours, {$(P10.price)}) and {P20.name} ({P20.hours} hours,{" "}
            {$(P20.price)}) are paid before the first session. {CANCEL_PRIVATE} {HOW_TO_CANCEL}
          </p>
          <p>
            Both carry the guarantee: if every requirement is met and the SAT misses the target, the
            guarantee works as it does on the cohort: half or all of the price back, depending on
            the SAT score. Instead of money, the family can take {bonus[P10.id].freeSessions} free
            sessions on {P10.name} or {bonus[P20.id].freeSessions} on {P20.name}. You choose. A
            session cancelled with less than {G.private.cancelHours} hours&apos; notice counts as a
            used session. A session beyond the package is {halfOf(G.private.extraSessionPrice * 2)}.
          </p>
        </section>

        <section id="schools">
          <h2>{CONTENTS[3].title}</h2>
          <p>
            The price is agreed with each school before its students start. Every student gets{" "}
            {GIVEN_PRO.name} on an account of their own.
          </p>
        </section>

        <section id="tutor-plan">
          <h2>{CONTENTS[4].title}</h2>
          <p>
            {$(TA.monthly)} a month per tutor. A tutor&apos;s first plan starts with a{" "}
            {TUTOR_TRIAL.days}-day free trial. Cancel before it ends and you pay nothing. Each card
            or payment account gets one free tutor trial. If yours already had one, your first
            payment is taken on the first day. Cancel any time from Billing; the plan runs to the
            end of the month you paid for, and then your students&apos; free {GIVEN_PRO.name} plans
            end too.
          </p>
        </section>

        <section id="earlier">
          <h2>{CONTENTS[5].title}</h2>
          <p>
            These terms do not replace or reduce terms attached to an earlier purchase. If your
            confirmation or account shows different terms, contact billing so the purchase record
            can be reviewed. {CANCEL_EARLIER}
          </p>
        </section>

        <div>
          <a href={ROUTES.terms}>Terms of Service</a>
        </div>
      </LegalFrame>
    </SitePage>
  );
}
