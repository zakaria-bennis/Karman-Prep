import SitePage from "@/components/site/SitePage";
import FreeTestSections from "@/components/site/free-test/FreeTestSections";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import { FREE_TEST } from "@/lib/marketing/free-test-copy";
import "../styles/free-test-wide.css";

export const metadata = pageMeta(ROUTES.freeTest, FREE_TEST.title, FREE_TEST.description);

export default function FreePracticeTestPage() {
  return (
    <SitePage kind="lit" next="freeTest" className={`sells ${litFonts}`}>
      <FreeTestSections />
    </SitePage>
  );
}
