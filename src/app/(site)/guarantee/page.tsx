import SitePage from "@/components/site/SitePage";
import GuaranteeSections from "@/components/site/deal/GuaranteeSections";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import { guaranteeMax } from "@/lib/marketing/offer";
import "../styles/more-wide.css";

export const metadata = pageMeta(
  ROUTES.guarantee,
  "SAT score guarantee, or your money back | Karman Prep",
  `Up to +${guaranteeMax("private")} points on the SAT, or your money back. How many points we guarantee for your starting score, what you do to earn it, and how to claim it.`
);

/* In the home page's world, on the SAT Program page's frame (founder, 2026-11-12). */
export default function GuaranteePage() {
  return (
    <SitePage kind="lit" next="guarantee" className={`${litFonts} tight`}>
      <GuaranteeSections />
    </SitePage>
  );
}
