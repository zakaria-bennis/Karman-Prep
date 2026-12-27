import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import TeachSections from "@/components/site/teach/TeachSections";

export const metadata = pageMeta(
  ROUTES.teach,
  "SAT tutor jobs, online | Karman Prep",
  "Apply to teach the SAT at Karman, one-on-one or in small live classes. Send your resume and a two-minute video of you teaching one question."
);

export default function TeachPage() {
  return (
    <SitePage kind="lit" next="teach" className={litFonts}>
      <TeachSections />
    </SitePage>
  );
}
