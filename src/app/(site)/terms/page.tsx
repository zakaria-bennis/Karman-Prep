// ============================================================
// Terms of Service page
// ============================================================

import { PRO_TERMS } from "@/lib/pro-guarantee/words";
import SitePage from "@/components/site/SitePage";
import LegalFrame from "@/components/site/company/LegalFrame";
import NeededCredits from "@/components/site/company/NeededCredits";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import {
  DEPOSIT_OPENS,
  FULL_OPENS,
  CONTACT,
  formatPrice as $,
  FREE_PLAN,
  GUARANTEE as G,
  type GuaranteeTrack,
  guaranteeBandLabel,
  MARCH_PROGRAM as MP,
  PLAN_RENEWAL,
  GIVEN_PRO,
  PRIVATE_PACKAGES,
  PRO_PLAN,
  PRO_TRIAL,
  TUTOR_AFFILIATE_PLAN as TA,
  TUTOR_TRIAL,
  TERMS_EFFECTIVE,
} from "@/lib/marketing/offer";
import { monthsInWords } from "@/lib/marketing/number-words";
import { SCHOLARSHIP_TERMS_SECTION } from "@/lib/scholarship/terms-section";
import "../styles/more-wide.css";
import "../styles/legal-wide.css";

const [P10, P20] = PRIVATE_PACKAGES;

/** "+200 points from a baseline of 1200 or lower; +160 from 1210 to 1300; ..." for one track. */
const targets = (track: GuaranteeTrack) =>
  G.bands
    .map(
      (b, i) =>
        `+${b[track]}${i === 0 ? " points from a baseline of" : " from"} ${guaranteeBandLabel(i)}`
    )
    .join("; ");

export const metadata = pageMeta(
  ROUTES.terms,
  "Terms of Service | Karman Prep",
  "Karman's Terms of Service covering plans and billing, school licenses, tutor affiliates, cancellation, sessions, the guarantee, and acceptable use."
);

const SECTIONS = [
  {
    id: "acceptance",
    title: "1. Acceptance of Terms",
    content: `By creating a Karman account or using the Karman platform (karmanprep.com), you agree to these Terms of Service and our Privacy Policy. If you do not agree, do not use the platform. These terms apply to all users including students, parents, and tutors.`,
  },
  {
    id: "subscriptions",
    title: "2. Plans & Billing",
    content: null,
    list: [
      `Karman's plans: ${FREE_PLAN.name} (${FREE_PLAN.questionLimit} practice questions in total and one full-length practice test, no payment required); ${PRO_PLAN.name}, ${$(PRO_PLAN.monthly)} a month, ${$(PRO_PLAN.threeMonths)} every 3 months, or ${$(PRO_PLAN.year)} for 12 months; the ${MP.planName}, ${$(MP.price)}; ${P10.name}, ${P10.hours} hours for ${$(P10.price)}; ${P20.name}, ${P20.hours} hours for ${$(P20.price)}; school licenses, at a price agreed with each school; ${TA.name}, ${$(TA.monthly)} a month per tutor. A first ${PRO_PLAN.name} plan starts with a ${PRO_TRIAL.days}-day free trial, and a first ${TA.name} plan with a ${TUTOR_TRIAL.days}-day free trial. For each of the two, a card or payment account gets one free trial; if it already had one, the first payment is taken on the first day. Unless it is cancelled before the trial ends, the plan is then charged at the price shown at checkout.`,
      "The amount and the charge date are shown at checkout before you pay.",
      `The monthly and 3-month ${PRO_PLAN.name} plans renew until cancelled. ${PLAN_RENEWAL} The 12-month ${PRO_PLAN.name} plan is one payment for twelve months and does not renew. The ${MP.planName} and the private packages are one-time payments and do not renew.`,
      `A school license gives each student ${GIVEN_PRO.name}. ${GIVEN_PRO.without.school} A tutor's code gives each student ${GIVEN_PRO.name} with the parent portal. ${GIVEN_PRO.without.tutor}`,
      `The ${MP.planName} is paid in full, or with a ${$(MP.depositAmount)} refundable deposit and ${MP.installments.count} payments of ${$(MP.installments.amount)}. The deposit is part of the ${$(MP.price)}, not extra. A seat paid in full opens everything in ${PRO_PLAN.name} ${FULL_OPENS.before}, and a seat held with the deposit opens it ${DEPOSIT_OPENS.before}. If that day has already passed when you pay, it opens right away. A seat whose first class has no date yet opens once the date is set, by the same rule. A ${PRO_PLAN.name} plan the student already has stays on until the seat opens, billed as usual, then ends, and the time left on it is not refunded. Private packages are paid in full before the first session. They open everything in ${PRO_PLAN.name} until the student's SAT, and for longer while any hours are left. The student can move that date later once; after that, ${PRO_PLAN.name} goes on until a later date only if their tutor or Karman agrees.`,
      `A student who has private hours left must use them all before a seat in the ${MP.planName} can be reserved for them, in full or with the deposit. A session that is booked counts as used once it is done.`,
      `A school license gives every enrolled student ${GIVEN_PRO.name} on an account of their own. It is not a shared pool of questions or seats. The price is agreed with each school before its students start.`,
      `A ${TA.name} subscription comes with one code. Up to ${TA.maxStudents} students who redeem it get ${GIVEN_PRO.name} free while the tutor's subscription is active, its free trial included; when it ends, those students move to the ${FREE_PLAN.name} plan unless they buy a plan of their own. The tutor can see each redeemed student's progress, assign work, manage the roster and remove a student. A student can leave a tutor's roster at any time.`,
      "All prices are in USD and inclusive of applicable taxes where required.",
      "We reserve the right to change pricing with 30 days' advance notice by email. Continued use after the notice period constitutes acceptance of the new price.",
    ],
  },
  {
    id: "cancellation",
    title: "3. Cancellation",
    content: null,
    list: [
      `You may cancel at any time: a ${PRO_PLAN.name} subscription in Settings, under Plan; a ${TA.name} subscription in the tutor portal, on the Code page, under Billing; or either one by emailing ${CONTACT.billing}.`,
      "Cancellation stops future billing. You retain full platform access through the end of your current billing period.",
      "Cancellation does not automatically generate a refund for the current billing period. See our Refund Policy for details.",
    ],
  },
  {
    id: "sessions",
    title: "4. Session Policies",
    content: null,
    list: [
      `Private sessions must be cancelled with at least ${G.private.cancelHours} hours' notice. A later cancellation or a no-show counts as a used session of the package.`,
      `${P10.name} is scheduled up to twice a week. ${P20.name} has no weekly limit. A session beyond the package is $${G.private.extraSessionPrice.toFixed(2)}.`,
      "Three or more no-shows within a single month may result in account review and temporary suspension of session scheduling privileges.",
      "Session recordings: live cohort classes and private sessions are held on Zoom and are recorded. Zoom tells everyone in the session that recording is on. By joining a session, the student, and a parent or guardian for a student under 18, agree to the recording. Karman uses recordings and their transcripts to write session notes, plan homework and review tutoring quality.",
      "Karman reserves the right to substitute an equivalent tutor if your scheduled tutor is unavailable, with advance notice where possible.",
    ],
  },
  {
    id: "guarantee",
    title: "5. The Karman Guarantee",
    content: `The ${MP.planName}, ${P10.name} and ${P20.name} carry the Karman guarantee. The target depends on the baseline score and the plan. On ${P20.name}: ${targets("private")}. On the ${MP.planName} and ${P10.name}: ${targets("cohort")}. From a baseline of ${G.noGuaranteeFrom} or higher there is no points target: the guarantee is a higher score, and if the score does not rise, the student receives ${monthsInWords(G.highStartProMonths)} of Pro at no charge. A ${G.topScore} always counts. If every requirement is met and the SAT falls short, the family gets the remedy shown at karmanprep.com/guarantee, on every plan that carries the guarantee: with half the target or more, half of the price back; with less than half the target, all of the price back. Instead of money, the family may choose the next cohort free on the ${MP.planName}, ${G.private.packages[P10.id].freeSessions} free sessions on ${P10.name}, or ${G.private.packages[P20.id].freeSessions} free sessions on ${P20.name}. On private tutoring the requirements are: ${G.private.requirements.map((r) => r.charAt(0).toLowerCase() + r.slice(1, -1)).join("; ")}. On the ${MP.planName}, the student attends at least ${G.minClassesAttended} of the ${MP.totalClasses} live classes. Every class counts, starting with the first. All ${MP.fullLengthTests} full-length practice tests are required, one each week. One may be taken up to a week late; a test that is not made up by then ends the guarantee. ${FREE_PLAN.name}, school licenses and ${TA.name} plans carry no guarantee. ${PRO_PLAN.name} has a guarantee of its own, in section 5a. The baseline is ${G.baseline}; a PSAT score is not accepted. The requirements, eligibility and how to claim are listed in full on the guarantee page. Before a claim is paid:`,
    list: [...G.proof],
  },
  { id: "pro-guarantee", title: `5a. ${PRO_TERMS.title}`, content: PRO_TERMS.content },
  {
    id: "acceptable-use",
    title: "6. Acceptable Use",
    content: null,
    list: [
      "Accounts are for individual use only. Sharing login credentials with others is prohibited and may result in account termination.",
      "You may not reproduce, distribute, or resell any Karman curriculum, lesson content, or platform materials without written permission.",
      "You may not record tutoring sessions without the explicit consent of your tutor and Karman.",
      "Abusive, harassing, or disrespectful behavior toward tutors or Karman staff will result in immediate account termination without refund.",
      "Karman's platform and content are for lawful educational use only.",
    ],
  },
  {
    id: "intellectual-property",
    title: "7. Intellectual Property",
    content: `All content on the Karman platform, including lessons, diagnostic questions, curriculum materials, graphics, and software, is the exclusive property of Karman or its licensors. Nothing in these Terms grants you ownership or a license to use Karman's intellectual property outside of your personal, non-commercial educational use on the platform.`,
  },
  {
    id: "disclaimers",
    title: "8. Disclaimers & Limitation of Liability",
    content: null,
    list: [
      'Karman provides the platform "as is" and guarantees no specific score outcome, except as sections 5 and 5a say for the plans that carry it.',
      "Karman is not liable for internet connectivity issues, College Board testing irregularities, or student circumstances outside our control that affect test performance.",
      "To the maximum extent permitted by law, Karman's total liability for any claim is limited to the amount you paid in the preceding 3 months.",
    ],
  },
  {
    id: "governing-law",
    title: "9. Governing Law",
    content: `These Terms are governed by the laws of the State of Texas, United States, without regard to conflict of law principles. Any disputes will be resolved in the courts of Travis County, Texas.`,
  },
  {
    id: "changes",
    title: "10. Changes to These Terms",
    content: `Karman may update these Terms at any time. We will notify you by email at least 14 days before material changes take effect. Continued use of the platform after that date constitutes acceptance of the updated Terms.`,
  },
  {
    id: "contact",
    title: "11. Contact",
    content: `For billing or policy questions, write to ${CONTACT.billing}.`,
  },
  SCHOLARSHIP_TERMS_SECTION,
];

export default function TermsPage() {
  return (
    <SitePage kind="lit" next="terms" className={`${litFonts} rl-legal tight`}>
      <LegalFrame
        title="Terms of Service"
        intro={<p>Effective {TERMS_EFFECTIVE}. Governing law: Texas, United States.</p>}
        contents={SECTIONS}
      >
        {SECTIONS.map((section) => (
          <section key={section.id} id={section.id}>
            <h2>{section.title}</h2>
            {section.content && <p>{section.content}</p>}
            {section.list && (
              <ul>
                {section.list.map((item, i) => (
                  <li key={i}>
                    <span />
                    {item}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}

        <div>
          <a href="/privacy">Privacy Policy</a>
          <a href="/refunds">Refund Policy</a>
          <a href="/guarantee">Score Guarantee</a>
        </div>
        <NeededCredits />
      </LegalFrame>
    </SitePage>
  );
}
