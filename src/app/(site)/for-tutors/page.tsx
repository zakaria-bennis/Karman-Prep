import SitePage from "@/components/site/SitePage";
import TutorsSections from "@/components/site/audience/TutorsSections";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import { TUTOR_AFFILIATE_PLAN as TA } from "@/lib/marketing/offer";
import "../styles/more-wide.css";

export const metadata = pageMeta(
  ROUTES.tutors,
  "Software for SAT tutors | Karman Prep",
  TA.summary
);

/** Signed-out tutors create an account first, then go straight to checkout for this plan. */
const START = `${ROUTES.checkout}?plan=${TA.id}`;

/* In the home page's world (founder, 2026-11-11): the landscape travels with the visitor from page to page.
   This page flies the valley and the fjord. */
export default function ForTutorsPage() {
  return (
    <SitePage kind="lit" next="tutors" className={`${litFonts} tight`}>
      <TutorsSections start={START} />
    </SitePage>
  );
}
