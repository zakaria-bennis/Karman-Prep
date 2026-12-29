import SitePage from "@/components/site/SitePage";
import ResearchSections from "@/components/site/company/ResearchSections";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";

export const metadata = pageMeta(
  ROUTES.research,
  "How to study for the SAT: the research | Karman Prep",
  "Eight studies on how students learn, what each one found, and how Karman teaches because of it."
);

/* A museum the visitor walks through (founder, 2026-12-24). */
export default function ResearchPage() {
  return (
    <SitePage kind="lit" next="research" className={litFonts}>
      <ResearchSections />
    </SitePage>
  );
}
