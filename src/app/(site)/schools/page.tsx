import SitePage from "@/components/site/SitePage";
import SchoolsSections from "@/components/site/audience/SchoolsSections";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import "../styles/more-wide.css";

export const metadata = pageMeta(
  ROUTES.schools,
  "SAT prep for high schools and districts | Karman Prep",
  "SAT practice for every student at their own level, and a portal that shows teachers what to teach this week and who needs help. Book a call about your school."
);

/* In the home page's world (founder, 2026-11-11): the landscape travels with the visitor from page to page.
   This page flies the stretch from the snowy peaks down into the valley. */
export default function SchoolsPage() {
  return (
    <SitePage kind="lit" next="schools" className={`${litFonts} tight`}>
      <SchoolsSections />
    </SitePage>
  );
}
