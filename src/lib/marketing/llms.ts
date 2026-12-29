// llms.txt: what Karman is, on one plain page, for an AI assistant that asks for it. Google Search does not
// read this file (its AI optimization guide, read 2026-12-24); other assistants may. Every price, date and
// number comes from offer.ts, so it can never disagree with the pages.
import { ROUTES } from "@/components/site/routes";
import {
  CONTACT,
  FREE_PLAN,
  formatPrice,
  GUARANTEE,
  guaranteeMax,
  MARCH_PROGRAM as MP,
  PRIVATE_PACKAGES,
  PRO_GUARANTEE,
  PRO_NO_TARGET_FROM,
  PRO_PLAN,
  QUESTION_BANK,
  TRACK_RECORD,
  TUTOR_AFFILIATE_PLAN,
  TUTOR_TRIAL,
} from "@/lib/marketing/offer";
import { PRO_FREE } from "@/lib/pro-guarantee/words";
import { siteOrigin } from "@/lib/marketing/public-pages";
import { COLLEGE_COUNT } from "@/lib/marketing/search/college-scores";
import { COUNTRIES, otherLangOf, pathOf } from "@/lib/marketing/search/countries";
import { LANGUAGES, type OtherLang } from "@/lib/marketing/search/countries/languages";
import { GUIDES, guidePath, otherGuideLang } from "@/lib/marketing/search/guides";
import { STATES, statePath } from "@/lib/marketing/search/states";
import { openPrograms } from "@/lib/reserve/programs";

/** The whole file, with the cohorts whose registration is still open at `now`. */
export function llmsText(now: Date): string {
  const also = (l: OtherLang | undefined, say: (l: OtherLang) => string) => (l ? say(l) : "");
  const at = (path: string) => siteOrigin() + (path === "/" ? "" : path);
  const cohorts = openPrograms(now).map((p) => `${p.starts}, for the ${p.sat} SAT`);
  const packages = PRIVATE_PACKAGES.map(
    (p) => `${p.name} is ${p.hours} one-hour sessions for ${formatPrice(p.price)}`
  );
  return `# Karman Prep

> Karman Prep is an online SAT prep company. It offers live classes of up to ${MP.paidSeats} students, private one-on-one tutoring and self-study, each with a written score guarantee. Prices are in US dollars.

## Plans

- [Live SAT classes](${at(ROUTES.program)}): ${MP.weeks} weeks, ${MP.totalClasses} live classes of ${MP.classMinutes} minutes, ${MP.fullLengthTests} full-length practice tests, ${formatPrice(MP.price)}. Classes are grouped by starting score.${cohorts.length ? ` Open now: ${cohorts.join("; ")}.` : ""}
- [Private SAT tutoring](${at(ROUTES.private)}): ${packages.join("; ")}.
- [${PRO_PLAN.name}, self-study](${at(ROUTES.pricing)}): ${formatPrice(PRO_PLAN.monthly)} a month, ${formatPrice(PRO_PLAN.threeMonths)} for three months or ${formatPrice(PRO_PLAN.year)} for a year. ${QUESTION_BANK.verifiedCount} original practice questions across ${QUESTION_BANK.skills} SAT skills, and ${QUESTION_BANK.proTests} full-length practice tests.
- Free: ${FREE_PLAN.questionLimit} practice questions and one [full-length practice test](${at(ROUTES.freeTest)}). An account is needed, and no payment is required.

## Score guarantee

- [Every rule of the guarantee](${at(ROUTES.guarantee)}). The points depend on the starting score: up to +${guaranteeMax("private")} on Private 20, up to +${guaranteeMax("cohort")} on the live classes and Private 10, and up to +${PRO_GUARANTEE.bands[0].gain} on ${PRO_PLAN.name}. From a starting score of ${GUARANTEE.noGuaranteeFrom} there is no points target.
- On the live classes and private tutoring, a student who does the required work and falls short gets half or all of the price back, or the next cohort or more sessions free. The family chooses.
- On ${PRO_PLAN.name}, a student who does the required work and falls short gets ${PRO_FREE}, to try again for the next SAT. There is no money back. ${PRO_PLAN.name} has no points target from a starting score of ${PRO_NO_TARGET_FROM}.

## Results

- Average gain: ${TRACK_RECORD.averageGain} points. Source: ${TRACK_RECORD.sourceLabel}. This is from one-on-one tutoring, not from the classes or self-study.

## Free SAT guides

- [Average SAT scores at ${COLLEGE_COUNT} U.S. colleges](${at(ROUTES.collegeScores)}): type a score to see where it falls. The numbers are from the U.S. Department of Education's College Scorecard.
${STATES.map((s) => `- [${s.headline}](${at(statePath(s.facts.slug))}): ${s.holds}.`).join("\n")}
${GUIDES.map((g) => `- [${g.headline}](${at(guidePath(g.slug))}): ${g.holds}${also(otherGuideLang(g.slug), (l) => `. It is also [in ${LANGUAGES[l].english}](${at(guidePath(g.slug, l))})`)}.`).join("\n")}
- [SAT prep outside the United States](${at(ROUTES.satPrep)}): SAT scores by program, what a score is worth in scholarships, and which test date misses the national exams, for India, Pakistan, Bangladesh, Egypt, Morocco, Algeria, Tunisia and Kenya.
${COUNTRIES.map((c) => `- [The SAT in ${c.name}](${at(pathOf(c))})${also(otherLangOf(c), (l) => ` ([in ${LANGUAGES[l].english}](${at(pathOf(c, l))}))`)}`).join("\n")}

## For schools and tutors

- [Schools](${at(ROUTES.schools)}): SAT practice for every student, and a portal that shows teachers what to teach and who needs help. Book a call to talk about your school.
- [Independent SAT tutors](${at(ROUTES.tutors)}): ${formatPrice(TUTOR_AFFILIATE_PLAN.monthly)} a month for up to ${TUTOR_AFFILIATE_PLAN.maxStudents} students. A new tutor's first ${TUTOR_TRIAL.days} days are free.
- [Teach at Karman](${at(ROUTES.teach)})

## More

- [About](${at(ROUTES.about)})
- [The research behind the teaching](${at(ROUTES.research)})
- [Questions and answers](${at(ROUTES.faq)})
- [Refund policy](${at(ROUTES.refunds)})
- [Contact](${at(ROUTES.contact)}): ${CONTACT.general}

SAT is a trademark of the College Board, which does not endorse Karman Prep.
`;
}
