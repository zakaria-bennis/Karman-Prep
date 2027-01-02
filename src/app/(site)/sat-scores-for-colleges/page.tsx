import SitePage from "@/components/site/SitePage";
import CollegeScores from "@/components/site/search/CollegeScores";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import { COLLEGE_SCORES } from "@/lib/marketing/search/college-scores";
import "../styles/more-wide.css";

export const metadata = pageMeta(
  ROUTES.collegeScores,
  COLLEGE_SCORES.title,
  COLLEGE_SCORES.description
);

export default function CollegeScoresPage() {
  return (
    <SitePage kind="lit" next="collegeScores" className={`${litFonts} tight`}>
      <CollegeScores />
    </SitePage>
  );
}
