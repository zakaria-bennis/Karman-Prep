import SitePage from "@/components/site/SitePage";
import ResearchSections from "@/components/site/company/ResearchSections";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import { STUDY_COUNT } from "@/lib/marketing/site-copy-research";
import "../styles/more-wide.css";
import "../styles/research-wide.css";

export const metadata = pageMeta(
  ROUTES.research,
  "How to study for the SAT: the research | Karman Prep",
  `${STUDY_COUNT} studies on how students learn, what each one found, and how Karman teaches because of it.`
);

/* A museum the visitor walks through (founder, 2026-12-24). */
export default function ResearchPage() {
  return (
    <SitePage kind="lit" next="research" className={`${litFonts} tight`}>
      <ResearchSections />
    </SitePage>
  );
}
