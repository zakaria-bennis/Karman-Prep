import { PRO_REMEDY } from "@/lib/pro-guarantee/words";
import SitePage from "@/components/site/SitePage";
import LegalFrame, { type LegalPart } from "@/components/site/company/LegalFrame";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import {
  CONTACT,
  formatPrice as $,
  GUARANTEE as G,
  MARCH_PROGRAM as MP,
  PLAN_RENEWAL,
  PRACTICE_PLAN,
  PRIVATE_PACKAGES,
  PRO_PLAN,
  PRO_TRIAL,
  SCHOOL_PLAN,
  TUTOR_AFFILIATE_PLAN as TA,
} from "@/lib/marketing/offer";

export const metadata = pageMeta(
  ROUTES.refunds,
  "Karman Prep: Refund Policy",
  `Refunds and cancellation at Karman Prep: ${PRO_PLAN.name}, the ${$(MP.price)} cohort and its deposit, private tutoring, school licenses and tutor affiliates.`
);

const [P10, P20] = PRIVATE_PACKAGES;
const bonus = G.private.packages;
/** Half a package price, with cents: "$747.50". */
const halfOf = (price: number) =>
  `$${(price / 2).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

/** The parts of the page, for the contents card (each is a section's heading below). */
const CONTENTS: LegalPart[] = [
  { id: "plans", title: PRO_PLAN.name },
  { id: "cohort", title: `The ${MP.planName}` },
  { id: "private", title: "Private tutoring" },
  { id: "schools", title: "School licenses" },
  { id: "tutor-plan", title: TA.name },
  { id: "earlier", title: "Previously purchased plans" },
];

export default function RefundsPage() {
  return (
    <SitePage kind="lit" className={`${litFonts} rl-legal`}>
      <LegalFrame
        title="Refund and cancellation information"
        intro={
          <>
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
          <h2>{PRO_PLAN.name}</h2>
          <p>
            {PRO_PLAN.name} is {$(PRO_PLAN.monthly)} a month, {$(PRO_PLAN.threeMonths)} every 3
            months, or {$(PRO_PLAN.year)} for 12 months. The monthly and 3-month plans renew until
            cancelled. {PLAN_RENEWAL} The 12-month plan is one payment for twelve months and does
            not renew. The time you have already paid for is not refunded. Your first{" "}
            {PRO_PLAN.name} plan starts with a {PRO_TRIAL.days}-day free trial. Cancel before it
            ends and you pay nothing.
          </p>
          <p>
            {PRO_PLAN.name} carries a score guarantee. {PRO_REMEDY}{" "}
            <a href={`${ROUTES.guarantee}#pro`}>What your student does for it</a>. The{" "}
            {PRACTICE_PLAN.name} plan, which a school or a tutor&apos;s code gives a student, is not
            sold on its own and has no guarantee.
          </p>
        </section>

        <section id="cohort">
          <h2>The {MP.planName}</h2>
          <p>
            The cohort is {$(MP.price)}, paid in full or with a {$(MP.depositAmount)} deposit and{" "}
            {MP.installments.count} payments of {$(MP.installments.amount)}. The deposit is part of
            the {$(MP.price)}, not extra, and it is refunded in full if you cancel before the first
            class.
          </p>
          <p>
            After classes start, the guarantee decides any refund: half or all of the price back, or
            the next cohort free, depending on the SAT score. You choose.
          </p>
          <a href={ROUTES.guarantee}>Read the guarantee in full</a>
        </section>

        <section id="private">
          <h2>Private tutoring</h2>
          <p>
            {P10.name} ({P10.hours} hours, {$(P10.price)}) and {P20.name} ({P20.hours} hours,{" "}
            {$(P20.price)}) are paid before the first session. Both carry the guarantee: if every
            requirement is met and the SAT misses the target, the guarantee works as it does on the
            cohort: half or all of the price back, depending on the SAT score. Instead of money, the
            family can take {bonus[P10.id].freeSessions} free sessions on {P10.name} or{" "}
            {bonus[P20.id].freeSessions} on {P20.name}. You choose. A session cancelled with less
            than {G.private.cancelHours} hours&apos; notice counts as a used session. A session
            beyond the package is {halfOf(G.private.extraSessionPrice * 2)}.
          </p>
        </section>

        <section id="schools">
          <h2>School licenses</h2>
          <p>
            The first year is free. After that, a school is billed{" "}
            {$(SCHOOL_PLAN.pricePerStudentPerYear)} per student a year, and every student gets a{" "}
            {PRACTICE_PLAN.name} plan of their own.
          </p>
        </section>

        <section id="tutor-plan">
          <h2>{TA.name}</h2>
          <p>
            {$(TA.monthly)} a month per tutor. Cancel any time from Billing; the plan runs to the
            end of the month you paid for, and then your students&apos; free {PRACTICE_PLAN.name}{" "}
            plans end too.
          </p>
        </section>

        <section id="earlier">
          <h2>Previously purchased plans</h2>
          <p>
            These terms do not replace or reduce terms attached to an earlier purchase. If your
            confirmation or account shows different terms, contact billing so the purchase record
            can be reviewed.
          </p>
        </section>

        <div>
          <a href={ROUTES.terms}>Terms of Service</a>
        </div>
      </LegalFrame>
    </SitePage>
  );
}
