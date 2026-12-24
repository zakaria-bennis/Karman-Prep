import SitePage from "@/components/site/SitePage";
import ResearchSections from "@/components/site/company/ResearchSections";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";

export const metadata = pageMeta(
  ROUTES.research,
  "Karman Prep: The research behind our design",
  "The seven ways Karman helps a student remember an SAT skill, and a link to the study behind each one."
);

/* In the home page's world (founder, 2026-11-11). Research flies the start of the route, from above the
   clouds at dawn down towards the first peaks. */
export default function ResearchPage() {
  return (
    <SitePage kind="lit" next="research" className={litFonts}>
      <ResearchSections />
    </SitePage>
  );
}
