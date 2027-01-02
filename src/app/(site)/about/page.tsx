import SitePage from "@/components/site/SitePage";
import AboutSections from "@/components/site/company/AboutSections";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import "../styles/more-wide.css";

export const metadata = pageMeta(
  ROUTES.about,
  "About Karman Prep: SAT tutoring parents can follow",
  "Karman prints every rule of its guarantee where you can read it, and shows parents every practice day, score and session."
);

/* In the home page's world (founder, 2026-11-11): the landscape keeps travelling from page to page. About
   flies the stretch after the SAT Program's, from the last of the valleys into the late afternoon. */
export default function AboutPage() {
  return (
    <SitePage kind="lit" next="about" className={`${litFonts} tight`}>
      <AboutSections />
    </SitePage>
  );
}
