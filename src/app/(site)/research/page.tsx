import SitePage from "@/components/site/SitePage";
import ResearchSections from "@/components/site/company/ResearchSections";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";

export const metadata = pageMeta(
  ROUTES.research,
  "How to study for the SAT: the research | Karman Prep",
  "Seven study methods that help you remember an SAT skill, what the research found about each one, and a link to every study."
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
