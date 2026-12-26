import SitePage from "@/components/site/SitePage";
import SchoolsSections from "@/components/site/audience/SchoolsSections";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import { formatPrice, GIVEN_PRO, SCHOOL_PLAN } from "@/lib/marketing/offer";

export const metadata = pageMeta(
  ROUTES.schools,
  "SAT prep for schools: the first year is free | Karman Prep",
  `SAT prep for high schools and districts: every student gets ${GIVEN_PRO.name} on an account of their own. The first year is free, then ${formatPrice(SCHOOL_PLAN.pricePerStudentPerYear)} per student a year.`
);

/* In the home page's world (founder, 2026-11-11): the landscape travels with the visitor from page to page.
   This page flies the stretch from the snowy peaks down into the valley. */
export default function SchoolsPage() {
  return (
    <SitePage kind="lit" next="schools" className={litFonts}>
      <SchoolsSections />
    </SitePage>
  );
}
