import SitePage from "@/components/site/SitePage";
import ResearchSections from "@/components/site/company/ResearchSections";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import { section } from "@/lib/marketing/site-copy";

export const metadata = pageMeta(
  ROUTES.research,
  "How to study for the SAT: the research | Karman Prep",
  "Eight studies on how students learn, what each one found, and how Karman teaches because of it."
);

/* A gallery the visitor walks through, with windows onto the site's valley (founder, 2026-12-24). */
export default function ResearchPage() {
  return (
    <SitePage kind="lit" next="research" leave={section(81).leave} className={litFonts}>
      <ResearchSections />
    </SitePage>
  );
}
